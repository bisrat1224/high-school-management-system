import {
  ConflictException,
  ForbiddenException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import type { PasswordHasher } from '@nestjs/authentication';
import { QueryFailedError, type Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Subcity } from '../../../config/location.enum.js';
import { Role } from '../../../config/roles.enum.js';
import { Sex } from '../../../config/sex.enum.js';
import type { User } from '../../user.entity.js';
import type { Role as RoleEntity } from '../entities/role.entity.js';
import {
  INVALID_CREDENTIALS_MESSAGE,
  LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
} from '../config/auth.constants.js';
import { CredentialsService } from './credentials.service.js';

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    isActive: true,
    username: 'abebe.kebede',
    passwordHash: '$scrypt$ln=17,r=8,p=1$salt$hash',
    firstName: 'Abebe',
    fathersName: 'Kebede',
    grandFathersname: 'Tadesse',
    role: Role.TEACHER,
    DOB: new Date('1995-01-01'),
    sex: Sex.M,
    phoneNumber: '+251911223344',
    email: 'abebe@example.com',
    subcity: Subcity.BOLE,
    woreda: 3,
    faydaNo: null,
    failedLoginAttempts: 0,
    lockedUntil: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    lastUpdated: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  } as User;
}

describe('CredentialsService', () => {
  let userRepo: {
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    manager: { query: ReturnType<typeof vi.fn> };
  };
  let roleRepo: {
    find: ReturnType<typeof vi.fn>;
  };
  let passwordHasher: {
    hash: ReturnType<typeof vi.fn>;
    verify: ReturnType<typeof vi.fn>;
    needsRehash: ReturnType<typeof vi.fn>;
  };
  let service: CredentialsService;

  beforeEach(() => {
    userRepo = {
      findOne: vi.fn(),
      create: vi.fn((data: Partial<User>) => makeUser(data)),
      save: vi.fn((entity: User) => Promise.resolve(entity)),
      manager: { query: vi.fn(() => Promise.resolve([])) },
    };
    roleRepo = {
      find: vi.fn(() => Promise.resolve([])),
    };
    passwordHasher = {
      hash: vi.fn(() => Promise.resolve('hashed-password')),
      verify: vi.fn(() => Promise.resolve(true)),
      needsRehash: vi.fn(() => false),
    };
    service = new CredentialsService(
      userRepo as unknown as Repository<User>,
      roleRepo as unknown as Repository<RoleEntity>,
      passwordHasher as unknown as PasswordHasher,
    );
  });

  it('runs passwordHasher.verify with undefined for unknown usernames', async () => {
    userRepo.findOne.mockResolvedValue(null);
    passwordHasher.verify.mockResolvedValue(false);

    await expect(
      service.verifyCredentials('missing', 'secret123'),
    ).rejects.toThrow(new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE));
    expect(passwordHasher.verify).toHaveBeenCalledWith('secret123', undefined);
  });

  it('increments failed attempts and locks account after 5 failures', async () => {
    const user = makeUser({
      failedLoginAttempts: MAX_FAILED_LOGIN_ATTEMPTS - 1,
    });
    userRepo.findOne.mockResolvedValue(user);
    passwordHasher.verify.mockResolvedValue(false);

    const before = Date.now();
    await expect(
      service.verifyCredentials(user.username!, 'wrongpass'),
    ).rejects.toThrow(new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE));
    const after = Date.now();

    expect(userRepo.save).toHaveBeenCalledTimes(1);
    expect(user.failedLoginAttempts).toBe(MAX_FAILED_LOGIN_ATTEMPTS);
    expect(user.lockedUntil).not.toBeNull();
    expect(user.lockedUntil!.getTime()).toBeGreaterThanOrEqual(
      before + LOCKOUT_DURATION_MS,
    );
    expect(user.lockedUntil!.getTime()).toBeLessThanOrEqual(
      after + LOCKOUT_DURATION_MS,
    );
  });

  it('rejects valid password while account is locked with 423 Locked', async () => {
    const user = makeUser({
      failedLoginAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
      lockedUntil: new Date(Date.now() + 10 * 60 * 1000),
    });
    userRepo.findOne.mockResolvedValue(user);
    passwordHasher.verify.mockResolvedValue(true);

    await expect(
      service.verifyCredentials(user.username!, 'ValidPass1'),
    ).rejects.toMatchObject({
      status: HttpStatus.LOCKED,
    });
  });

  it('returns generic 401 for wrong password while account is locked', async () => {
    const user = makeUser({
      failedLoginAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
      lockedUntil: new Date(Date.now() + 10 * 60 * 1000),
    });
    userRepo.findOne.mockResolvedValue(user);
    passwordHasher.verify.mockResolvedValue(false);

    await expect(
      service.verifyCredentials(user.username!, 'wrong'),
    ).rejects.toThrow(new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE));
    expect(userRepo.save).not.toHaveBeenCalled();
  });

  it('resets failed attempts to 1 on typo after an expired lockout', async () => {
    const user = makeUser({
      failedLoginAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
      lockedUntil: new Date(Date.now() - 1000),
    });
    userRepo.findOne.mockResolvedValue(user);
    passwordHasher.verify.mockResolvedValue(false);

    await expect(
      service.verifyCredentials(user.username!, 'wrong'),
    ).rejects.toThrow(UnauthorizedException);

    expect(user.failedLoginAttempts).toBe(1);
    expect(user.lockedUntil).toBeNull();
  });

  it('rejects deactivated accounts after verifying password', async () => {
    const user = makeUser({ isActive: false });
    userRepo.findOne.mockResolvedValue(user);
    passwordHasher.verify.mockResolvedValue(true);

    await expect(
      service.verifyCredentials(user.username!, 'ValidPass1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('clears lockout state, rehashes when needed, and strips passwordHash', async () => {
    const user = makeUser({ failedLoginAttempts: 3, lockedUntil: null });
    userRepo.findOne.mockResolvedValue(user);
    passwordHasher.verify.mockResolvedValue(true);
    passwordHasher.needsRehash.mockReturnValue(true);
    passwordHasher.hash.mockResolvedValue('new-hash');

    const result = await service.verifyCredentials(
      user.username!,
      'ValidPass1',
    );

    expect(user.failedLoginAttempts).toBe(0);
    expect(user.passwordHash).toBe('new-hash');
    expect(userRepo.save).toHaveBeenCalledWith(user);
    expect('passwordHash' in result).toBe(false);
    expect(result.username).toBe(user.username);
  });

  it('hashes password on registerUser and omits passwordHash in response', async () => {
    const result = await service.registerUser({
      username: 'selam.tadesse',
      password: 'Password1',
      firstName: 'Selam',
      fathersName: 'Tadesse',
      grandFathersname: 'Bekele',
      role: Role.STUDENT,
      DOB: '2009-05-10',
      sex: Sex.F,
      phoneNumber: '+251911223344',
      subcity: Subcity.BOLE,
      woreda: 3,
    });

    expect(passwordHasher.hash).toHaveBeenCalledWith('Password1');
    expect(result.username).toBe('selam.tadesse');
    expect('passwordHash' in result).toBe(false);
  });

  it('maps Postgres unique violation (23505) to ConflictException', async () => {
    const duplicateError = Object.assign(new Error('duplicate key'), {
      code: '23505',
    });
    userRepo.save.mockRejectedValue(
      new QueryFailedError('INSERT INTO users', [], duplicateError),
    );

    await expect(
      service.registerUser({
        username: 'duplicate',
        password: 'Password1',
        firstName: 'Selam',
        fathersName: 'Tadesse',
        grandFathersname: 'Bekele',
        role: Role.STUDENT,
        DOB: '2009-05-10',
        sex: Sex.F,
        phoneNumber: '+251911223344',
        subcity: Subcity.BOLE,
        woreda: 3,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('returns null from findActiveUserById when user is missing or inactive', async () => {
    userRepo.manager.query.mockResolvedValueOnce([]);
    expect(await service.findActiveUserById('missing')).toBeNull();

    userRepo.manager.query.mockResolvedValueOnce([
      { id: 'user-1', isActive: false, role: Role.TEACHER, roles: [], permissions: [] },
    ]);
    expect(await service.findActiveUserById('user-1')).toBeNull();
  });

  it('loads DB-backed roles and permissions in findActiveUserById', async () => {
    userRepo.manager.query.mockResolvedValueOnce([
      {
        id: 'user-1',
        isActive: true,
        username: 'abebe.kebede',
        firstName: 'Abebe',
        fathersName: 'Kebede',
        grandFathersname: 'Tadesse',
        email: 'abebe@example.com',
        role: Role.TEACHER,
        roles: [Role.OFFICE_CLERK],
        permissions: ['users:create', 'students:create'],
      },
    ]);

    const result = await service.findActiveUserById('user-1');
    expect(result).toEqual({
      id: 'user-1',
      isActive: true,
      username: 'abebe.kebede',
      firstName: 'Abebe',
      fathersName: 'Kebede',
      grandFathersname: 'Tadesse',
      email: 'abebe@example.com',
      role: Role.TEACHER,
      roles: [Role.OFFICE_CLERK],
      permissions: ['users:create', 'students:create'],
    });
  });
});
