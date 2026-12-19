import type { TokenService } from '@nestjs/authentication';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '../../../config/roles.enum.js';
import type { CredentialsService } from './credentials.service.js';
import type { AuthUserResponseDTO } from '../dto/auth-user-response.dto.js';
import { TokensService } from './tokens.service.js';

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

const sampleTokens = {
  accessToken: 'header.payload.signature',
  expiresIn: 900,
  refreshToken: 'refresh-token-value',
};

describe('TokensService', () => {
  let credentialsService: {
    verifyCredentials: ReturnType<typeof vi.fn>;
  };
  let tokenService: {
    issue: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    revoke: ReturnType<typeof vi.fn>;
  };
  let service: TokensService;

  beforeEach(() => {
    credentialsService = {
      verifyCredentials: vi.fn(() => Promise.resolve(sampleUser)),
    };
    tokenService = {
      issue: vi.fn(() => Promise.resolve(sampleTokens)),
      refresh: vi.fn(() => Promise.resolve(sampleTokens)),
      revoke: vi.fn(() => Promise.resolve(true)),
    };
    service = new TokensService(
      credentialsService as unknown as CredentialsService,
      tokenService as unknown as TokenService,
    );
  });

  it('verifies credentials and issues an access + refresh token pair', async () => {
    const result = await service.issue({
      username: 'abebe.kebede',
      password: 'Password1!',
    });

    expect(credentialsService.verifyCredentials).toHaveBeenCalledWith(
      'abebe.kebede',
      'Password1!',
    );
    expect(tokenService.issue).toHaveBeenCalledWith('user-1', {
      method: 'password',
    });
    expect(result).toEqual({ ...sampleTokens, user: sampleUser });
  });

  it('rotates tokens via TokenService.refresh', async () => {
    expect(await service.refresh('old-refresh')).toEqual(sampleTokens);
    expect(tokenService.refresh).toHaveBeenCalledWith('old-refresh');
  });

  it('revokes tokens without exposing whether they existed', async () => {
    tokenService.revoke.mockResolvedValue(false);
    await expect(service.revoke('unknown')).resolves.toBeUndefined();
    expect(tokenService.revoke).toHaveBeenCalledWith('unknown');
  });
});
