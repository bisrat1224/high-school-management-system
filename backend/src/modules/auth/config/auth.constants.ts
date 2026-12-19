/**
 * Named security constants derived from Group_5_SRS.pdf (Section 3.3.9) and US-02.
 */

// Maximum consecutive failed logins before locking the account (SRS NFR-9.3)
export const MAX_FAILED_LOGIN_ATTEMPTS = 5;

// Account lockout window in milliseconds: 15 minutes (SRS NFR-9.3)
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

// Browser session inactivity timeout (SRS NFR-9.4)
export const SESSION_IDLE_TIMEOUT = '15m';

// Maximum lifetime of a session regardless of activity
export const SESSION_ABSOLUTE_TTL = '7d';

// Short-lived JWT access token lifetime so revocations take effect quickly
export const ACCESS_TOKEN_TTL = '15m';

// Minimum password length required when creating accounts (SRS NFR-9.2)
export const PASSWORD_MIN_LENGTH = 8;

// Require lowercase, uppercase, digit, and non-whitespace special character (spaces allowed)
export const PASSWORD_COMPLEXITY_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).+$/;

// Minimum HS256 secret byte length enforced by @nestjs/authentication
export const MIN_JWT_SECRET_BYTES = 32;

// Generic error message so login responses never reveal whether username or password failed (US-02)
export const INVALID_CREDENTIALS_MESSAGE = 'Invalid username or password';

export const ACCOUNT_LOCKED_MESSAGE =
  'Account is temporarily locked due to repeated failed attempts. Try again later.';

export const ACCOUNT_DEACTIVATED_MESSAGE = 'Account is deactivated';
