import { describe, expect, it } from 'vitest';
import { AppDataSource, createDataSourceOptions } from './data-source.js';

describe('createDataSourceOptions', () => {
  it('defaults to safe postgres options with synchronize disabled', () => {
    const options = createDataSourceOptions({});

    expect(options.type).toBe('postgres');
    expect(options.synchronize).toBe(false);
    expect('useUTC' in options ? options.useUTC : undefined).toBe(true);
    expect(options).toMatchObject({
      host: 'localhost',
      port: 5432,
      username: 'postgres',
      password: '',
      database: 'hsms',
    });
  });

  it('uses DATABASE_URL when provided', () => {
    const url = 'postgresql://hsms_user:secret@db.internal:5433/hsms_prod';
    const options = createDataSourceOptions({
      DATABASE_URL: url,
      NODE_ENV: 'production',
      DB_SSL: 'true',
    });

    expect(options).toMatchObject({
      type: 'postgres',
      url,
      synchronize: false,
      logging: false,
      ssl: true,
    });
  });

  it('falls back to default port when DB_PORT is invalid', () => {
    const options = createDataSourceOptions({
      DB_PORT: 'not-a-port',
      DB_HOST: '127.0.0.1',
      DB_NAME: 'hsms_test',
    });

    expect(options).toMatchObject({
      host: '127.0.0.1',
      port: 5432,
      database: 'hsms_test',
    });
  });

  it('exports an initialized AppDataSource configuration', () => {
    expect(AppDataSource.options.type).toBe('postgres');
    expect(AppDataSource.options.synchronize).toBe(false);
  });
});
