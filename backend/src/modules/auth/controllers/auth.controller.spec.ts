import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Subcity } from '../../../config/location.enum.js';
import { Role } from '../../../config/roles.enum.js';
import { Sex } from '../../../config/sex.enum.js';
import { AuthController } from './auth.controller.js';
import type { AuthService } from '../services/auth.service.js';
import type { AuthUserResponseDTO } from '../dto/auth-user-response.dto.js';

const sampleUser: AuthUserResponseDTO = {
  id: 'user-1',
  username: 'abebe.kebede',
  firstName: 'Abebe',
  fathersName: 'Kebede',
  grandFathersname: 'Tadesse',
  role: Role.TEACHER,
  email: 'abebe@example.com',
  isActive: true,
};

describe('AuthController', () => {
  let authService: {
    login: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
    register: ReturnType<typeof vi.fn>;
    findAllRoles: ReturnType<typeof vi.fn>;
    findRoleById: ReturnType<typeof vi.fn>;
    findAllPermissions: ReturnType<typeof vi.fn>;
  };
  let controller: AuthController;

  beforeEach(() => {
    authService = {
      login: vi.fn(() => Promise.resolve({ user: sampleUser })),
      logout: vi.fn(() => Promise.resolve(undefined)),
      register: vi.fn(() => Promise.resolve(sampleUser)),
      findAllRoles: vi.fn(),
      findRoleById: vi.fn(),
      findAllPermissions: vi.fn(),
    };
    controller = new AuthController(authService as unknown as AuthService);
  });

  it('delegates login to AuthService', async () => {
    const dto = { username: 'abebe.kebede', password: 'Password1!' };
    expect(await controller.login(dto)).toEqual({ user: sampleUser });
    expect(authService.login).toHaveBeenCalledWith(dto);
  });

  it('delegates logout to AuthService', async () => {
    await expect(controller.logout()).resolves.toBeUndefined();
    expect(authService.logout).toHaveBeenCalledTimes(1);
  });

  it('delegates register to AuthService', async () => {
    const dto = {
      username: 'selam.tadesse',
      password: 'Password1!',
      firstName: 'Selam',
      fathersName: 'Tadesse',
      grandFathersname: 'Bekele',
      role: Role.STUDENT,
      DOB: '2009-05-10',
      sex: Sex.F,
      phoneNumber: '+251911223344',
      subcity: Subcity.BOLE,
      woreda: 3,
    };

    expect(await controller.register(dto)).toEqual(sampleUser);
    expect(authService.register).toHaveBeenCalledWith(dto);
  });

  it('returns the current authenticated user from getMe', () => {
    const currentUser = { id: 'user-1', isActive: true, role: Role.TEACHER };
    expect(controller.getMe(currentUser)).toBe(currentUser);
  });
});
