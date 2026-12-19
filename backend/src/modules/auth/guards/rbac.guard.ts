import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../../../config/roles.enum.js';
import { AuthenticatedUserDTO } from '../dto/authenticated-user.dto.js';
import { PermissionCode, ROLE_PERMISSIONS } from '../config/permissions.js';
import { IS_PUBLIC_KEY, PERMISSIONS_KEY, ROLES_KEY } from '../decorators/rbac.decorators.js';

/**
 * Enforces RBAC rules per Group_5_SRS.pdf (BR02, NFR-9.5):
 * 1. Allows @Public() routes.
 * 2. Requires an authenticated, active user account.
 * 3. Validates @RequireRoles() and @RequirePermissions() metadata.
 */
@Injectable()
export class RbacGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUserDTO }>();
    const user = request?.user;

    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    if (user.isActive === false) {
      throw new ForbiddenException('Account is deactivated');
    }

    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const userRoles = this.getUserRoles(user);

    if (requiredRoles?.length) {
      const hasRole = requiredRoles.some((role) => userRoles.includes(role));
      if (!hasRole) {
        throw new ForbiddenException('Insufficient role privileges');
      }
    }

    const requiredPermissions = this.reflector.getAllAndOverride<PermissionCode[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (requiredPermissions?.length) {
      const userPermissions = this.getUserPermissions(user, userRoles);
      const hasAllPermissions = requiredPermissions.every((perm) =>
        userPermissions.has(perm),
      );
      if (!hasAllPermissions) {
        throw new ForbiddenException('Insufficient permissions');
      }
    }

    return true;
  }

  private getUserRoles(user: AuthenticatedUserDTO): Role[] {
    const roles = new Set<Role>();
    if (user.role) {
      roles.add(user.role);
    }
    if (user.roles?.length) {
      for (const role of user.roles) {
        roles.add(role);
      }
    }
    return [...roles];
  }

  private getUserPermissions(user: AuthenticatedUserDTO, userRoles: Role[]): Set<string> {
    const permissions = new Set<string>(user.permissions ?? []);
    for (const role of userRoles) {
      const rolePerms = ROLE_PERMISSIONS[role];
      if (rolePerms) {
        for (const perm of rolePerms) {
          permissions.add(perm);
        }
      }
    }
    return permissions;
  }
}
