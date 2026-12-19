import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { Role } from '../../../config/roles.enum.js';
import { AuthenticatedUserDTO } from '../dto/authenticated-user.dto.js';
import { Permission } from '../config/permissions.js';
import { IS_PUBLIC_KEY, PERMISSIONS_KEY, ROLES_KEY } from '../decorators/rbac.decorators.js';
import { RbacGuard } from './rbac.guard.js';

function createMockContext(user?: AuthenticatedUserDTO): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

function createReflector(overrides: Record<string, unknown> = {}): Reflector {
  return {
    getAllAndOverride: vi.fn((key: string) => overrides[key]),
  } as unknown as Reflector;
}

describe('RbacGuard', () => {
  it('allows @Public() routes without a user', () => {
    const guard = new RbacGuard(createReflector({ [IS_PUBLIC_KEY]: true }));
    expect(guard.canActivate(createMockContext(undefined))).toBe(true);
  });

  it('throws UnauthorizedException when no user is attached', () => {
    const guard = new RbacGuard(createReflector());
    expect(() => guard.canActivate(createMockContext(undefined))).toThrow(
      UnauthorizedException,
    );
  });

  it('throws ForbiddenException for deactivated accounts', () => {
    const guard = new RbacGuard(createReflector());
    expect(() =>
      guard.canActivate(createMockContext({ id: 'u1', isActive: false, role: Role.TEACHER })),
    ).toThrow(ForbiddenException);
  });

  it('allows a user with a matching @RequireRoles() role', () => {
    const guard = new RbacGuard(
      createReflector({ [ROLES_KEY]: [Role.TEACHER, Role.SCHOOL_ADMINISTRATOR] }),
    );
    expect(
      guard.canActivate(createMockContext({ id: 'u1', isActive: true, role: Role.TEACHER })),
    ).toBe(true);
  });

  it('throws ForbiddenException when user lacks @RequireRoles() role', () => {
    const guard = new RbacGuard(
      createReflector({ [ROLES_KEY]: [Role.SCHOOL_ADMINISTRATOR] }),
    );
    expect(() =>
      guard.canActivate(createMockContext({ id: 'u1', isActive: true, role: Role.STUDENT })),
    ).toThrow(ForbiddenException);
  });

  it('allows a user whose role grants @RequirePermissions()', () => {
    const guard = new RbacGuard(
      createReflector({ [PERMISSIONS_KEY]: [Permission.ATTENDANCE_RECORD] }),
    );
    expect(
      guard.canActivate(createMockContext({ id: 'u1', isActive: true, role: Role.TEACHER })),
    ).toBe(true);
  });

  it('throws ForbiddenException when user lacks @RequirePermissions()', () => {
    const guard = new RbacGuard(
      createReflector({ [PERMISSIONS_KEY]: [Permission.USERS_CREATE] }),
    );
    expect(() =>
      guard.canActivate(createMockContext({ id: 'u1', isActive: true, role: Role.TEACHER })),
    ).toThrow(ForbiddenException);
  });
});
