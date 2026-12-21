import { type ArgumentsHost, HttpStatus } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { PostgresErrorFilter } from './postgres-error.filter.js';

function makeHost() {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('PostgresErrorFilter', () => {
  const filter = new PostgresErrorFilter();

  it('maps 22P02 invalid syntax (bad UUID) to 400 Bad Request', () => {
    const { host, status, json } = makeHost();
    const err = new QueryFailedError(
      'SELECT * FROM students WHERE id = $1',
      ['not-a-uuid'],
      Object.assign(new Error('invalid input syntax for type uuid'), {
        code: '22P02',
      }),
    );

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.BAD_REQUEST,
      message: 'Invalid identifier or date format',
      error: 'Bad Request',
    });
  });

  it('maps 22007 invalid date syntax to 400 Bad Request', () => {
    const { host, status } = makeHost();
    const err = new QueryFailedError(
      'SELECT * FROM attendance WHERE date = $1',
      ['bad'],
      Object.assign(new Error('invalid date'), { code: '22007' }),
    );

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
  });

  it('returns 500 without leaking raw SQL errors for other codes', () => {
    const { host, status, json } = makeHost();
    const err = new QueryFailedError(
      'SELECT secret',
      [],
      Object.assign(new Error('boom'), { code: 'XX000' }),
    );

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    });
  });
});
