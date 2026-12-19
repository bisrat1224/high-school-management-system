import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../user.entity.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { CredentialsService } from './credentials.service.js';
import { Permission } from './permission.entity.js';
import { JwtAuthProvider } from './providers/jwt-auth.provider.js';
import { SessionAuthProvider } from './providers/session-auth.provider.js';
import { RbacGuard } from './rbac.guard.js';
import { Role } from './role.entity.js';
import { TokensController } from './tokens.controller.js';
import { TokensService } from './tokens.service.js';

/**
 * AuthModule provides session and JWT authentication providers,
 * credential verification, account registration, Role/Permission entities, and RbacGuard.
 */
@Module({
  imports: [TypeOrmModule.forFeature([User, Role, Permission])],
  controllers: [AuthController, TokensController],
  providers: [
    AuthService,
    CredentialsService,
    TokensService,
    SessionAuthProvider,
    JwtAuthProvider,
    RbacGuard,
  ],
  exports: [
    TypeOrmModule,
    AuthService,
    CredentialsService,
    TokensService,
    RbacGuard,
  ],
})
export class AuthModule {}
