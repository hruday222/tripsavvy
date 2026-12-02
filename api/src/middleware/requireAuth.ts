import type { RequestHandler } from 'express';
import type { AuthUser, TokenVerifier } from '../auth.js';
import { AppError } from '../errors.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function requireAuth(verifier: TokenVerifier): RequestHandler {
  return async (req, _res, next) => {
    const match = /^Bearer (.+)$/i.exec(req.headers.authorization ?? '');
    if (!match) throw new AppError(401, 'UNAUTHENTICATED', 'Missing bearer token');
    req.user = await verifier.verify(match[1]!);
    next();
  };
}

/** For handlers behind requireAuth: returns the user or throws (keeps handlers free of `!`). */
export function currentUser(req: { user?: AuthUser }): AuthUser {
  if (!req.user) throw new AppError(401, 'UNAUTHENTICATED', 'Not signed in');
  return req.user;
}
