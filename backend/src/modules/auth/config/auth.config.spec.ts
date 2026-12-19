import type { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import { createAuthenticationOptions } from './auth.config.js';
import { ACCESS_TOKEN_TTL, SESSION_IDLE_TIMEOUT } from './auth.constants.js';

function makeConfig(values: Record<string, string | undefined>): ConfigService {
  return {
    get: <T>(key: string) => values[key] as T | undefined,
  } as ConfigService;
}

describe('createAuthenticationOptions', () => {
  it('throws when JWT_SECRET is missing or shorter than 32 bytes', () => {
    expect(() => createAuthenticationOptions(makeConfig({}))).toThrow(
      /at least 32 bytes/,
    );
    expect(() =>
      createAuthenticationOptions(makeConfig({ JWT_SECRET: 'too-short' })),
    ).toThrow(/at least 32 bytes/);
  });

  it('builds session and JWT options with SRS 15-minute idle timeout', () => {
    const secret = 'a'.repeat(32);
    const options = createAuthenticationOptions(
      makeConfig({
        JWT_SECRET: secret,
        SESSION_COOKIE_SECURE: 'false',
        SESSION_TRUSTED_ORIGINS: 'https://app.example.com, http://localhost:5173',
      }),
    );

    expect(options.session?.idleTtl).toBe(SESSION_IDLE_TIMEOUT);
    expect(options.session?.cookie?.secure).toBe(false);
    expect(options.session?.trustedOrigins).toEqual([
      'https://app.example.com',
      'http://localhost:5173',
    ]);
    expect(options.accessToken).toEqual({
      key: secret,
      ttl: ACCESS_TOKEN_TTL,
    });
  });
});
