import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '../../../config/roles.enum.js';
import type { AuthUserResponseDTO } from '../dto/auth-user-response.dto.js';
import { TokensController } from './tokens.controller.js';
import type { TokensService } from '../services/tokens.service.js';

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

describe('TokensController', () => {
  let tokensService: {
    issue: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    revoke: ReturnType<typeof vi.fn>;
  };
  let controller: TokensController;

  beforeEach(() => {
    tokensService = {
      issue: vi.fn(() => Promise.resolve({ ...sampleTokens, user: sampleUser })),
      refresh: vi.fn(() => Promise.resolve(sampleTokens)),
      revoke: vi.fn(() => Promise.resolve(undefined)),
    };
    controller = new TokensController(tokensService as unknown as TokensService);
  });

  it('delegates issue to TokensService', async () => {
    const dto = { username: 'abebe.kebede', password: 'Password1!' };
    expect(await controller.issue(dto)).toEqual({
      ...sampleTokens,
      user: sampleUser,
    });
    expect(tokensService.issue).toHaveBeenCalledWith(dto);
  });

  it('delegates refresh to TokensService', async () => {
    expect(await controller.refresh({ refreshToken: 'old-refresh' })).toEqual(
      sampleTokens,
    );
    expect(tokensService.refresh).toHaveBeenCalledWith('old-refresh');
  });

  it('delegates revoke to TokensService', async () => {
    await expect(
      controller.revoke({ refreshToken: 'unknown' }),
    ).resolves.toBeUndefined();
    expect(tokensService.revoke).toHaveBeenCalledWith('unknown');
  });
});
