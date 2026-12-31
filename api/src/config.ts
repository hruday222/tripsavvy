import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  GEOAPIFY_API_KEY: z.string().min(1, 'GEOAPIFY_API_KEY is required'),
  FIREBASE_PROJECT_ID: z.string().min(1, 'FIREBASE_PROJECT_ID is required'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  MIGRATE_ON_BOOT: z.enum(['true', 'false']).default('false'),
  // Cache-aside tuning
  TILE_DEG: z.coerce.number().positive().default(0.05),
  TILE_TTL_DAYS: z.coerce.number().positive().default(30),
  MAX_TILES_PER_REQUEST: z.coerce.number().int().positive().default(4),
  GEOAPIFY_LIMIT: z.coerce.number().int().min(1).max(500).default(300),
  GEOAPIFY_MAX_PAGES: z.coerce.number().int().min(1).max(10).default(2),
  GEOAPIFY_DAILY_BUDGET: z.coerce.number().int().min(0).default(0),
  TRUNCATED_TILE_TTL_HOURS: z.coerce.number().positive().default(6),
});

export interface Config {
  env: 'development' | 'test' | 'production';
  port: number;
  logLevel: string;
  databaseUrl: string;
  geoapifyApiKey: string;
  firebaseProjectId: string;
  corsOrigins: string[];
  migrateOnBoot: boolean;
  tileDeg: number;
  tileTtlMs: number;
  maxTilesPerRequest: number;
  geoapifyLimit: number;
  geoapifyMaxPages: number;
  geoapifyDailyBudget: number;
  truncatedTileTtlMs: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n  ');
    throw new Error(`Invalid environment configuration:\n  ${problems}`);
  }
  const e = parsed.data;
  return {
    env: e.NODE_ENV,
    port: e.PORT,
    logLevel: e.LOG_LEVEL,
    databaseUrl: e.DATABASE_URL,
    geoapifyApiKey: e.GEOAPIFY_API_KEY,
    firebaseProjectId: e.FIREBASE_PROJECT_ID,
    corsOrigins: e.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
    migrateOnBoot: e.MIGRATE_ON_BOOT === 'true',
    tileDeg: e.TILE_DEG,
    tileTtlMs: e.TILE_TTL_DAYS * 24 * 60 * 60 * 1000,
    maxTilesPerRequest: e.MAX_TILES_PER_REQUEST,
    geoapifyLimit: e.GEOAPIFY_LIMIT,
    geoapifyMaxPages: e.GEOAPIFY_MAX_PAGES,
    geoapifyDailyBudget: e.GEOAPIFY_DAILY_BUDGET,
    truncatedTileTtlMs: e.TRUNCATED_TILE_TTL_HOURS * 60 * 60 * 1000,
  };
}
