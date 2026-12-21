import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { QueryFailedError } from 'typeorm';

const INVALID_TEXT_REPRESENTATION = '22P02';
const INVALID_DATETIME_FORMAT = '22007';

/**
 * Translates PostgreSQL input-syntax errors (e.g. malformed UUIDs or dates)
 * into clean 400 Bad Request responses instead of leaking 500 errors.
 */
@Catch(QueryFailedError)
export class PostgresErrorFilter implements ExceptionFilter {
  catch(exception: QueryFailedError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const code = (exception.driverError as { code?: string } | undefined)?.code;

    if (
      code === INVALID_TEXT_REPRESENTATION ||
      code === INVALID_DATETIME_FORMAT
    ) {
      response.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Invalid identifier or date format',
        error: 'Bad Request',
      });
      return;
    }

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    });
  }
}
