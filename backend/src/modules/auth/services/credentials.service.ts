import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PasswordHasher } from '@nestjs/authentication';
import { Repository } from 'typeorm';
import type { Role as RoleEnum } from '../../../config/roles.enum.js';
import { isUniqueViolation } from '../../../utils/postgres-error.util.js';
import { User } from '../../user.entity.js';
import {
  ACCOUNT_DEACTIVATED_MESSAGE,
  ACCOUNT_LOCKED_MESSAGE,
  INVALID_CREDENTIALS_MESSAGE,
  LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
} from '../config/auth.constants.js';
import {
  type AuthUserResponseDTO,
  toAuthUserResponse,
} from '../dto/auth-user-response.dto.js';
import type { AuthenticatedUserDTO } from '../dto/authenticated-user.dto.js';
import type { RegisterUserDTO } from '../dto/register-user.dto.js';
import { Role } from '../entities/role.entity.js';

/**
 * Handles password hashing, timing-safe credential verification, account lockout
 * (SRS NFR-9.3), and admin/clerk user registration (US-01).
 */
@Injectable()
export class CredentialsService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Role)
    private readonly roleRepo: Repository<Role>,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /**
   * Creates a new user account with a scrypt-hashed password (SRS NFR-9.2).
   * Maps unique constraint conflicts (username, email, faydaNo) to 409 Conflict.
   */
  async registerUser(dto: RegisterUserDTO): Promise<AuthUserResponseDTO> {
    const passwordHash = await this.passwordHasher.hash(dto.password);

    const user = this.userRepo.create({
      username: dto.username,
      passwordHash,
      firstName: dto.firstName,
      fathersName: dto.fathersName,
      grandFathersname: dto.grandFathersname,
      role: dto.role,
      DOB: new Date(dto.DOB),
      sex: dto.sex,
      phoneNumber: dto.phoneNumber,
      email: dto.email ?? null,
      subcity: dto.subcity,
      woreda: dto.woreda,
      faydaNo: dto.faydaNo ?? null,
      isActive: dto.isActive ?? true,
    });

    try {
      const saved = await this.userRepo.save(user);
      return toAuthUserResponse(saved);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'An account with the same username, email, or Fayda number already exists',
        );
      }
      throw error;
    }
  }

  /**
   * Verifies username and password in constant time.
   * Always runs PasswordHasher.verify() even when the account does not exist so
   * response timing cannot reveal which usernames are registered.
   */
  async verifyCredentials(
    username: string,
    password: string,
  ): Promise<AuthUserResponseDTO> {
    const user = await this.userRepo.findOne({
      where: { username },
      select: {
        id: true,
        username: true,
        passwordHash: true,
        firstName: true,
        fathersName: true,
        grandFathersname: true,
        role: true,
        email: true,
        isActive: true,
        failedLoginAttempts: true,
        lockedUntil: true,
      },
    });

    const isValidPassword = await this.passwordHasher.verify(
      password,
      user?.passwordHash,
    );

    if (!user) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const now = new Date();
    const isCurrentlyLocked =
      user.lockedUntil !== null && user.lockedUntil.getTime() > now.getTime();

    if (!isValidPassword) {
      if (!isCurrentlyLocked) {
        await this.recordFailedAttempt(user, now);
      }
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    if (isCurrentlyLocked) {
      throw new HttpException(ACCOUNT_LOCKED_MESSAGE, HttpStatus.LOCKED);
    }

    if (!user.isActive) {
      throw new ForbiddenException(ACCOUNT_DEACTIVATED_MESSAGE);
    }

    await this.clearLockoutAndRehashIfNeeded(user, password);
    return toAuthUserResponse(user);
  }

  /**
   * Loads the current active user for session and JWT authentication providers.
   * Returning null immediately invalidates access for deleted or deactivated users.
   */
  async findActiveUserById(id: string): Promise<AuthenticatedUserDTO | null> {
    const user = await this.userRepo.findOne({
      where: { id },
      select: {
        id: true,
        isActive: true,
        role: true,
      },
    });

    if (!user || !user.isActive) {
      return null;
    }

    // Load DB-backed role and permission assignments so changes take effect on the next request
    const assignedRoles = await this.roleRepo.find({
      where: { users: { id: user.id } },
      relations: { permissions: true },
    });

    const roleNames = assignedRoles.map((r) => r.name as RoleEnum);
    const permissionCodes = [
      ...new Set(
        assignedRoles.flatMap((r) => (r.permissions ?? []).map((p) => p.code)),
      ),
    ];

    return {
      id: user.id,
      isActive: user.isActive,
      role: user.role,
      ...(roleNames.length ? { roles: roleNames } : {}),
      ...(permissionCodes.length ? { permissions: permissionCodes } : {}),
    };
  }

  private async recordFailedAttempt(user: User, now: Date): Promise<void> {
    // Reset counter if an older lockout already expired so one typo does not re-lock immediately
    const lockExpired =
      user.lockedUntil !== null && user.lockedUntil.getTime() <= now.getTime();
    const baseAttempts = lockExpired ? 0 : user.failedLoginAttempts;
    const nextAttempts = baseAttempts + 1;

    user.failedLoginAttempts = nextAttempts;
    user.lockedUntil =
      nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS
        ? new Date(now.getTime() + LOCKOUT_DURATION_MS)
        : null;

    await this.userRepo.save(user);
  }

  private async clearLockoutAndRehashIfNeeded(
    user: User,
    plaintextPassword: string,
  ): Promise<void> {
    let changed = false;

    if (user.failedLoginAttempts !== 0 || user.lockedUntil !== null) {
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
      changed = true;
    }

    if (
      user.passwordHash &&
      this.passwordHasher.needsRehash(user.passwordHash)
    ) {
      user.passwordHash = await this.passwordHasher.hash(plaintextPassword);
      changed = true;
    }

    if (changed) {
      await this.userRepo.save(user);
    }
  }
}
