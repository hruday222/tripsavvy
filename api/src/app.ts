import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, { type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import type { TokenVerifier } from './auth.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { requireAuth } from './middleware/requireAuth.js';
import { placesRouter } from './routes/places.js';
import { wishlistRouter } from './routes/wishlist.js';
import type { PlacesService } from './services/placesService.js';
import type { WishlistRepo } from './services/wishlistRepo.js';

export interface AppDeps {
  logger: Logger;
  corsOrigins: string[];
  placesService: PlacesService;
  wishlistRepo: WishlistRepo;
  verifier: TokenVerifier;
  /** Resolves if the database is reachable. */
  ping: () => Promise<void>;
}

export function createApp({ logger, corsOrigins, placesService, wishlistRepo, verifier, ping }: AppDeps): Express {
  const app = express();
  app.set('trust proxy', 1); // behind Render's proxy, so rate limiting sees the real client IP

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = (req.headers['x-request-id'] as string | undefined) ?? randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', async (_req, res) => {
    try {
      await ping();
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'degraded', db: 'unreachable' });
    }
  });

  // Each uncached map move can cost provider credits, so cap request volume per client.
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));
  app.use('/api/places', placesRouter(placesService)); // public: browsing needs no account
  app.use('/api/wishlist', requireAuth(verifier), wishlistRouter(wishlistRepo));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
