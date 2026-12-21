import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { PostgresErrorFilter } from './common/filters/postgres-error.filter.js';

const DEV_FRONTEND_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function getAllowedOrigins(): string[] {
  const raw =
    process.env.CORS_ORIGINS ?? process.env.SESSION_TRUSTED_ORIGINS ?? '';
  const configured = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  if (configured.length > 0) {
    return configured;
  }
  return process.env.NODE_ENV === 'production' ? [] : DEV_FRONTEND_ORIGINS;
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.length > 0) {
    app.enableCors({
      origin: allowedOrigins,
      credentials: true,
    });
  }
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
    }),
  );
  app.useGlobalFilters(new PostgresErrorFilter());
  await app.listen(process.env.PORT ?? 3000);
}

await bootstrap();
