import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { SignInService } from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { CredentialsService } from './credentials.service.js';
import type { AuthUserResponseDTO } from '../dto/auth-user-response.dto.js';
import type { LoginDTO } from '../dto/login.dto.js';
import type { RegisterUserDTO } from '../dto/register-user.dto.js';
import { Permission } from '../entities/permission.entity.js';
import { Role } from '../entities/role.entity.js';

/**
 * Coordinates session sign-in/sign-out, account registration, and RBAC
 * role/permission lookups so controllers stay pure routing layers.
 */
@Injectable()
export class AuthService {
  constructor(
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
}
