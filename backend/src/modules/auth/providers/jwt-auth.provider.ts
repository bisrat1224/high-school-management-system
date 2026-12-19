import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { CredentialsService } from '../services/credentials.service.js';
import type { AuthenticatedUserDTO } from '../dto/authenticated-user.dto.js';

/**
 * Authenticates API/mobile requests via Authorization: Bearer <jwt> (order 1).
 * Reads the current user and role from the database rather than trusting token
 * claims so deactivations and role updates apply immediately (SRS BR02).
 */
@Injectable()
export class JwtAuthProvider extends JwtBearerProvider<AuthenticatedUserDTO> {
  constructor(
    private readonly credentialsService: CredentialsService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 1 });
  }

  validate(claims: JwtClaims): Promise<AuthenticatedUserDTO | null> {
    if (!claims.sub) {
      return Promise.resolve(null);
    }
    return this.credentialsService.findActiveUserById(claims.sub);
  }
}
