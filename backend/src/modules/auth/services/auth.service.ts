import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { SignInService } from '@nestjs/authentication';
import { In, Repository } from 'typeorm';
import { isUniqueViolation } from '../../../utils/postgres-error.util.js';
import { User } from '../../user.entity.js';
import { CredentialsService } from './credentials.service.js';
import {
  type AuthUserResponseDTO,
  toAuthUserResponse,
} from '../dto/auth-user-response.dto.js';
import type { LoginDTO } from '../dto/login.dto.js';
import type { RegisterUserDTO } from '../dto/register-user.dto.js';
import type { UpdateUserDTO } from '../dto/update-user.dto.js';
import { Permission } from '../entities/permission.entity.js';
import { Role } from '../entities/role.entity.js';

/**
 * Coordinates session sign-in/sign-out, account management (US-01), and RBAC
 * role/permission lookups so controllers stay pure routing layers.
 */
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Role)
    private readonly roleRepo: Repository<Role>,
    @InjectRepository(Permission)
    private readonly permissionRepo: Repository<Permission>,
    private readonly credentialsService: CredentialsService,
    private readonly signInService: SignInService,
  ) {}

  async login(dto: LoginDTO): Promise<{ user: AuthUserResponseDTO }> {
    const user = await this.credentialsService.verifyCredentials(
      dto.username,
      dto.password,
    );
    await this.signInService.signIn(user.id, { method: 'password' });
    return { user };
  }

  async logout(): Promise<void> {
    const ended = await this.signInService.signOut();
    if (!ended) {
      throw new UnauthorizedException('No active session');
    }
  }

  register(dto: RegisterUserDTO): Promise<AuthUserResponseDTO> {
    return this.credentialsService.registerUser(dto);
  }

  findAllRoles(): Promise<Role[]> {
    return this.roleRepo.find({ relations: { permissions: true } });
  }

  async findRoleById(id: string): Promise<Role> {
    const role = await this.roleRepo.findOne({
      where: { id },
      relations: { permissions: true },
    });
    if (!role) {
      throw new NotFoundException(`Role ${id} not found`);
    }
    return role;
  }

  findAllPermissions(): Promise<Permission[]> {
    return this.permissionRepo.find();
  }

  async listUsers(q?: string): Promise<AuthUserResponseDTO[]> {
    const qb = this.userRepo
      .createQueryBuilder('u')
      .select([
        'u.id',
        'u.username',
        'u.firstName',
        'u.fathersName',
        'u.grandFathersname',
        'u.role',
        'u.email',
        'u.isActive',
      ])
      .orderBy('u.firstName', 'ASC')
      .addOrderBy('u.fathersName', 'ASC');

    if (q?.trim()) {
      const term = `%${q.trim()}%`;
      qb.where(
        '(u.username ILIKE :term OR u.firstName ILIKE :term OR u.fathersName ILIKE :term OR u.email ILIKE :term)',
        { term },
      );
    }

    const users = await qb.getMany();
    return users.map((user) => toAuthUserResponse(user));
  }

  async updateUser(
    userId: string,
    dto: UpdateUserDTO,
  ): Promise<AuthUserResponseDTO> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(`User ${userId} not found`);
    }

    if (dto.firstName !== undefined) user.firstName = dto.firstName;
    if (dto.fathersName !== undefined) user.fathersName = dto.fathersName;
    if (dto.grandFathersname !== undefined) {
      user.grandFathersname = dto.grandFathersname;
    }
    if (dto.phoneNumber !== undefined) user.phoneNumber = dto.phoneNumber;
    if (dto.email !== undefined) user.email = dto.email;
    if (dto.subcity !== undefined) user.subcity = dto.subcity;
    if (dto.woreda !== undefined) user.woreda = dto.woreda;

    try {
      const saved = await this.userRepo.save(user);
      return toAuthUserResponse(saved);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }
  }

  /**
   * Activates or deactivates a user account. When deactivated, active sessions
   * and tokens are rejected on the next request (US-01, BR02).
   */
  async setUserActiveStatus(
    userId: string,
    isActive: boolean,
  ): Promise<AuthUserResponseDTO> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(`User ${userId} not found`);
    }

    user.isActive = isActive;
    const saved = await this.userRepo.save(user);
    return toAuthUserResponse(saved);
  }

  async getUserRoles(userId: string): Promise<Role[]> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(`User ${userId} not found`);
    }

    return this.roleRepo.find({
      where: { users: { id: userId } },
      relations: { permissions: true },
    });
  }

  /**
   * Replaces a user's assigned RBAC roles in user_roles (US-01 multi-role requirement).
   */
  async assignRoles(userId: string, roleIds: string[]): Promise<Role[]> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(`User ${userId} not found`);
    }

    const uniqueRoleIds = [...new Set(roleIds)];
    const targetRoles = await this.roleRepo.find({
      where: { id: In(uniqueRoleIds) },
      relations: { permissions: true },
    });
    if (targetRoles.length !== uniqueRoleIds.length) {
      throw new BadRequestException('One or more role IDs do not exist');
    }

    const targetIdSet = new Set(uniqueRoleIds);
    const allRoles = await this.roleRepo.find({ relations: { users: true } });

    for (const role of allRoles) {
      const hasUser = (role.users ?? []).some((u) => u.id === userId);
      const shouldHaveUser = targetIdSet.has(role.id);

      if (shouldHaveUser && !hasUser) {
        role.users = [...(role.users ?? []), user];
        await this.roleRepo.save(role);
      } else if (!shouldHaveUser && hasUser) {
        role.users = (role.users ?? []).filter((u) => u.id !== userId);
        await this.roleRepo.save(role);
      }
    }

    return targetRoles;
  }
}
