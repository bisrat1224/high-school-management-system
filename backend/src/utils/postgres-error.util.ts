import { QueryFailedError } from 'typeorm';

const POSTGRES_UNIQUE_VIOLATION = '23505';

/**
 * Returns true when a TypeORM error wraps a PostgreSQL unique constraint violation.
 */
export function isUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError = error.driverError as { code?: unknown } | undefined;
  return driverError?.code === POSTGRES_UNIQUE_VIOLATION;
}
