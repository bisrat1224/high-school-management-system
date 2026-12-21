import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { AuthService } from '../services/auth.service.js';
import { AssignRolesDTO } from '../dto/assign-roles.dto.js';
import type { AuthUserResponseDTO } from '../dto/auth-user-response.dto.js';
import type { AuthenticatedUserDTO } from '../dto/authenticated-user.dto.js';
import { LoginDTO } from '../dto/login.dto.js';
import { RegisterUserDTO } from '../dto/register-user.dto.js';
import { SetUserStatusDTO } from '../dto/set-user-status.dto.js';
import { UpdateUserDTO } from '../dto/update-user.dto.js';
import { Permission } from '../config/permissions.js';
import { Public, RequirePermissions } from '../decorators/rbac.decorators.js';
import { RbacGuard } from '../guards/rbac.guard.js';

/**
 * Pure routing layer for session auth, account registration, current user,
 * and RBAC role/permission endpoints. All business logic lives in AuthService.
 */
@Controller('auth')
@UseGuards(RbacGuard)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // Sign-in creates a session cookie rather than a user resource, so return 200 instead of 201
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDTO): Promise<{ user: AuthUserResponseDTO }> {
    return this.authService.login(dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(): Promise<void> {
    return this.authService.logout();
  }

  // Per SRS US-01 and NFR-9.1, only authorized admins or delegated clerks create accounts
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(Permission.USERS_CREATE)
  register(@Body() dto: RegisterUserDTO): Promise<AuthUserResponseDTO> {
    return this.authService.register(dto);
  }

  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUserDTO): AuthenticatedUserDTO {
    return user;
  }

  @Get('roles')
  @RequirePermissions(Permission.ROLES_ASSIGN)
  getRoles() {
    return this.authService.findAllRoles();
  }

  @Get('roles/:id')
  @RequirePermissions(Permission.ROLES_ASSIGN)
  getRole(@Param('id') id: string) {
    return this.authService.findRoleById(id);
  }

  @Get('permissions')
  @RequirePermissions(Permission.ROLES_ASSIGN)
  getPermissions() {
    return this.authService.findAllPermissions();
  }

  @Get('users')
  @RequirePermissions(Permission.USERS_UPDATE)
  getUsers(@Query('q') q?: string): Promise<AuthUserResponseDTO[]> {
    return this.authService.listUsers(q);
  }

  @Patch('users/:id')
  @RequirePermissions(Permission.USERS_UPDATE)
  updateUser(
    @Param('id') id: string,
    @Body() dto: UpdateUserDTO,
  ): Promise<AuthUserResponseDTO> {
    return this.authService.updateUser(id, dto);
  }

  @Patch('users/:id/status')
  @RequirePermissions(Permission.USERS_DEACTIVATE)
  setUserStatus(
    @Param('id') id: string,
    @Body() dto: SetUserStatusDTO,
  ): Promise<AuthUserResponseDTO> {
    return this.authService.setUserActiveStatus(id, dto.isActive);
  }

  @Get('users/:id/roles')
  @RequirePermissions(Permission.ROLES_ASSIGN)
  getUserRoles(@Param('id') id: string) {
    return this.authService.getUserRoles(id);
  }

  @Put('users/:id/roles')
  @RequirePermissions(Permission.ROLES_ASSIGN)
  assignRoles(@Param('id') id: string, @Body() dto: AssignRolesDTO) {
    return this.authService.assignRoles(id, dto.roleIds);
  }
}
