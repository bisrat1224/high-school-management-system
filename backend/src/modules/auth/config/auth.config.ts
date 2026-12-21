import type { AuthenticationModuleOptions } from '@nestjs/authentication';
import type { ConfigService } from '@nestjs/config';
import {
  ACCESS_TOKEN_TTL,
  MIN_JWT_SECRET_BYTES,
  SESSION_ABSOLUTE_TTL,
  SESSION_IDLE_TIMEOUT,
} from './auth.constants.js';

/**
 * Builds @nestjs/authentication options for both cookie sessions (browser)
 * and Bearer JWT access + refresh tokens (API/mobile clients).
 */
export function createAuthenticationOptions(
  config: ConfigService,
): AuthenticationModuleOptions {
  const jwtSecret = config.get<string>('JWT_SECRET');
  if (!jwtSecret || Buffer.byteLength(jwtSecret, 'utf8') < MIN_JWT_SECRET_BYTES) {
    throw new Error(
      `JWT_SECRET must be set to at least ${MIN_JWT_SECRET_BYTES} bytes for HS256 signing`,
    );
  }

  const trustedOriginsRaw = config.get<string>('SESSION_TRUSTED_ORIGINS');
  const configuredOrigins = trustedOriginsRaw
    ? trustedOriginsRaw
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0)
    : [];
  const trustedOrigins =
    configuredOrigins.length > 0
      ? configuredOrigins
      : config.get<string>('NODE_ENV') === 'production'
        ? undefined
        : ['http://localhost:5173', 'http://127.0.0.1:5173'];

  return {
    session: {
      idleTtl: SESSION_IDLE_TIMEOUT,
      absoluteTtl: SESSION_ABSOLUTE_TTL,
      cookie: {
        // Default secure=true; set SESSION_COOKIE_SECURE=false only for plain HTTP dev on non-localhost hosts
        secure: config.get<string>('SESSION_COOKIE_SECURE') !== 'false',
      },
      ...(trustedOrigins?.length ? { trustedOrigins } : {}),
    },
    accessToken: {
      key: jwtSecret,
      ttl: ACCESS_TOKEN_TTL,
    },
  };
}
