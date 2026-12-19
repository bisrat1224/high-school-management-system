import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import { CredentialsService } from '../services/credentials.service.js';
import type { AuthenticatedUserDTO } from '../dto/authenticated-user.dto.js';

/**
 * Authenticates browser requests via HttpOnly session cookies (order 0).
 * Reloads the active user on every request so role changes and deactivations
 * take effect immediately (SRS BR02).
 */
@Injectable()
export class SessionAuthProvider extends SessionCookieProvider<AuthenticatedUserDTO> {
  constructor(
    private readonly credentialsService: CredentialsService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 0 });
  }

  validate(session: SessionRecord): Promise<AuthenticatedUserDTO | null> {
    return this.credentialsService.findActiveUserById(session.userId);
  }
}
