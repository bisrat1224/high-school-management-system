import path from 'node:path';
import { DataSource, type DataSourceOptions } from 'typeorm';

export interface DatabaseEnv {
  DATABASE_URL?: string;
  DB_HOST?: string;
  DB_PORT?: string | number;
  DB_USERNAME?: string;
  DB_PASSWORD?: string;
  DB_NAME?: string;
  DB_LOGGING?: string;
  DB_SSL?: string;
  NODE_ENV?: string;
}

const DEFAULT_DB_PORT = 5432;

export function createDataSourceOptions(
  env: DatabaseEnv = process.env,
): DataSourceOptions {
  const isTsRuntime = import.meta.filename?.endsWith('.ts') ?? false;
  const extension = isTsRuntime ? 'ts' : 'js';
  const rootDir = path.resolve(import.meta.dirname, '..');

  const parsedPort = Number(env.DB_PORT ?? DEFAULT_DB_PORT);
  const port =
    Number.isInteger(parsedPort) && parsedPort > 0
      ? parsedPort
      : DEFAULT_DB_PORT;
  const logging = env.DB_LOGGING === 'true' || env.NODE_ENV === 'development';

  const baseOptions = {
    type: 'postgres' as const,
    synchronize: false,
    logging,
    useUTC: true,
    extra: {
      max: 20,
      idleTimeoutMillis: 30_000,
    },
    ...(env.DB_SSL === 'true' ? { ssl: true } : {}),
    entities: [path.join(rootDir, '**', `*.entity.${extension}`)],
    migrations: [path.join(rootDir, 'migrations', `*.${extension}`)],
    subscribers: [],
  };

  if (env.DATABASE_URL) {
    return {
      ...baseOptions,
      url: env.DATABASE_URL,
    };
  }

  return {
    ...baseOptions,
    host: env.DB_HOST ?? 'localhost',
    port,
    username: env.DB_USERNAME ?? 'postgres',
    password: env.DB_PASSWORD ?? '',
    database: env.DB_NAME ?? 'hsms',
  };
}

export const AppDataSource = new DataSource(createDataSourceOptions());
