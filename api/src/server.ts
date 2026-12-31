import pino from 'pino';
import { createApp } from './app.js';
import { createFirebaseVerifier } from './auth.js';
import { loadConfig } from './config.js';
import { createDb } from './db.js';
import { runMigrations } from './migrate.js';
import { GeoapifyClient } from './services/geoapify.js';
import { createPlacesService } from './services/placesService.js';
import { KnexPlacesRepo } from './services/repo.js';
import { KnexWishlistRepo } from './services/wishlistRepo.js';

const config = loadConfig();
const logger = pino({ level: config.logLevel });
const db = createDb(config.databaseUrl);

if (config.migrateOnBoot) {
  const applied = await runMigrations(db);
  logger.info({ applied }, 'migrations complete');
}

const repo = new KnexPlacesRepo(db);
const placesService = createPlacesService(
  repo,
  new GeoapifyClient(
    config.geoapifyApiKey,
    fetch,
    undefined,
    config.geoapifyMaxPages,
  ),
  {
    tileDeg: config.tileDeg,
    tileTtlMs: config.tileTtlMs,
    truncatedTileTtlMs: config.truncatedTileTtlMs,
    maxTilesPerRequest: config.maxTilesPerRequest,
    providerLimit: config.geoapifyLimit,
    dailyProviderBudget: config.geoapifyDailyBudget,
  },
  logger,
);

const app = createApp({
  logger,
  corsOrigins: config.corsOrigins,
  placesService,
  wishlistRepo: new KnexWishlistRepo(db),
  verifier: createFirebaseVerifier(config.firebaseProjectId),
  ping: () => repo.ping(),
});
const server = app.listen(config.port, '0.0.0.0', () => logger.info({ port: config.port }, 'api listening'));

const shutdown = (signal: string) => {
  logger.info({ signal }, 'shutting down');
  server.close(async () => {
    await db.destroy();
    process.exit(0);
  });
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
