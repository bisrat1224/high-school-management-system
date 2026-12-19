import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { SignInService } from '@nestjs/authentication';
import type { Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Subcity } from '../../../config/location.enum.js';
import { Role as RoleEnum } from '../../../config/roles.enum.js';
import { Sex } from '../../../config/sex.enum.js';
import type { User } from '../../user.entity.js';
import { AuthService } from './auth.service.js';
import type { CredentialsService } from './credentials.service.js';
import type { AuthUserResponseDTO } from '../dto/auth-user-response.dto.js';
import type { Permission } from '../entities/permission.entity.js';
import type { Role } from '../entities/role.entity.js';

const sampleUser: AuthUserResponseDTO = {
  id: 'user-1',
  username: 'abebe.kebede',
  firstName: 'Abebe',
  fathersName: 'Kebede',
  grandFathersname: 'Tadesse',
  role: RoleEnum.TEACHER,
  email: 'abebe@example.com',
  isActive: true,
};

describe('AuthService', () => {
  let userRepo: {
    findOne: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let roleRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let permissionRepo: {
    find: ReturnType<typeof vi.fn>;
  };
  let credentialsService: {
    verifyCredentials: ReturnType<typeof vi.fn>;
    registerUser: ReturnType<typeof vi.fn>;
  };
  let signInService: {
    signIn: ReturnType<typeof vi.fn>;
    signOut: ReturnType<typeof vi.fn>;
  };
  let service: AuthService;

  beforeEach(() => {
    userRepo = {
      findOne: vi.fn(() =>
        Promise.resolve({
          id: sampleUser.id,
          username: sampleUser.username,
          firstName: sampleUser.firstName,
          fathersName: sampleUser.fathersName,
          grandFathersname: sampleUser.grandFathersname,
          role: sampleUser.role,
          email: sampleUser.email,
          isActive: sampleUser.isActive,
        } as User),
      ),
      save: vi.fn((u: User) => Promise.resolve(u)),
    };
    roleRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(),
      save: vi.fn((r: Role) => Promise.resolve(r)),
    };
    permissionRepo = {
      find: vi.fn(),
    };
    credentialsService = {
      verifyCredentials: vi.fn(() => Promise.resolve(sampleUser)),
      registerUser: vi.fn(() => Promise.resolve(sampleUser)),
    };
    signInService = {
      signIn: vi.fn(() => Promise.resolve({})),
      signOut: vi.fn(() => Promise.resolve(true)),
    };
    service = new AuthService(
      userRepo as unknown as Repository<User>,
      roleRepo as unknown as Repository<Role>,
      permissionRepo as unknown as Repository<Permission>,
      credentialsService as unknown as CredentialsService,
      signInService as unknown as SignInService,
    );
  });

  it('verifies credentials and starts a browser session on login', async () => {
    const result = await service.login({
      username: 'abebe.kebede',
      password: 'Password1!',
    });

    expect(credentialsService.verifyCredentials).toHaveBeenCalledWith(
      'abebe.kebede',
      'Password1!',
    );
    expect(signInService.signIn).toHaveBeenCalledWith('user-1', {
      method: 'password',
    });
    expect(result).toEqual({ user: sampleUser });
  });

  it('ends the active session on logout', async () => {
    await expect(service.logout()).resolves.toBeUndefined();
    expect(signInService.signOut).toHaveBeenCalledTimes(1);
  });

  it('throws UnauthorizedException when logout has no live session', async () => {
    signInService.signOut.mockResolvedValue(false);
    await expect(service.logout()).rejects.toThrow(UnauthorizedException);
  });

  it('delegates registration to CredentialsService', async () => {
    const dto = {
      username: 'selam.tadesse',
      password: 'Password1!',
      firstName: 'Selam',
      fathersName: 'Tadesse',
      grandFathersname: 'Bekele',
      role: RoleEnum.STUDENT,
      DOB: '2009-05-10',
      sex: Sex.F,
      phoneNumber: '+251911223344',
      subcity: Subcity.BOLE,
      woreda: 3,
    };

    const result = await service.register(dto);
    expect(credentialsService.registerUser).toHaveBeenCalledWith(dto);
    expect(result).toEqual(sampleUser);
  });

  it('updates user fields and strips passwordHash', async () => {
    const result = await service.updateUser('user-1', { firstName: 'Dawit' });
    expect(result.firstName).toBe('Dawit');
    expect('passwordHash' in result).toBe(false);
  });

  it('activates and deactivates a user account', async () => {
    const deactivated = await service.setUserActiveStatus('user-1', false);
    expect(deactivated.isActive).toBe(false);

    const reactivated = await service.setUserActiveStatus('user-1', true);
    expect(reactivated.isActive).toBe(true);
  });

  it('rejects assignRoles when user is missing or role IDs do not exist', async () => {
    userRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.assignRoles('missing', ['r1'])).rejects.toThrow(
      NotFoundException,
    );

    roleRepo.find.mockResolvedValueOnce([]);
    await expect(
      service.assignRoles('user-1', ['missing-role']),
    ).rejects.toThrow(BadRequestException);
  });

  it('replaces assigned roles in user_roles', async () => {
    const targetRole = { id: 'r2', name: RoleEnum.OFFICE_CLERK, users: [] };
    const oldRole = {
      id: 'r1',
      name: RoleEnum.TEACHER,
      users: [{ id: 'user-1' }],
    };

    roleRepo.find
      .mockResolvedValueOnce([targetRole])
      .mockResolvedValueOnce([oldRole, targetRole]);

    const result = await service.assignRoles('user-1', ['r2']);
    expect(result).toEqual([targetRole]);
    expect(roleRepo.save).toHaveBeenCalledTimes(2);
    expect(oldRole.users).toEqual([]);
    expect(targetRole.users).toHaveLength(1);
  });
});
