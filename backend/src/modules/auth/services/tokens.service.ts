import { Injectable } from '@nestjs/common';
import { TokenService, type TokenPair } from '@nestjs/authentication';
import { CredentialsService } from './credentials.service.js';
import type { AuthUserResponseDTO } from '../dto/auth-user-response.dto.js';
import type { LoginDTO } from '../dto/login.dto.js';

/**
 * Coordinates Bearer JWT issuance, rotation, and revocation so TokensController
 * stays a pure routing layer.
 */
@Injectable()
export class TokensService {
  constructor(
    private readonly credentialsService: CredentialsService,
    private readonly tokenService: TokenService,
  ) {}

  async issue(
    dto: LoginDTO,
  ): Promise<TokenPair & { user: AuthUserResponseDTO }> {
    const user = await this.credentialsService.verifyCredentials(
      dto.username,
      dto.password,
    );
    const tokens = await this.tokenService.issue(user.id, {
      method: 'password',
    });
    return { ...tokens, user };
  }

  refresh(refreshToken: string): Promise<TokenPair> {
    return this.tokenService.refresh(refreshToken);
  }

  // RFC 7009: swallow unknown-token result so callers cannot probe valid tokens
  async revoke(refreshToken: string): Promise<void> {
    await this.tokenService.revoke(refreshToken);
  }
}
