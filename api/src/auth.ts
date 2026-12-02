import { type JWTVerifyGetKey, createRemoteJWKSet, jwtVerify } from 'jose';
import { AppError } from './errors.js';

export interface AuthUser {
  uid: string;
  email?: string;
}

export interface TokenVerifier {
  verify(token: string): Promise<AuthUser>;
}

const FIREBASE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

/**
 * Verifies Firebase ID tokens (RS256 JWTs) against Google's public keys. No service account needed:
 * the signature, issuer and audience checks only require the Firebase project id.
 */
export function createFirebaseVerifier(
  projectId: string,
  keys: JWTVerifyGetKey = createRemoteJWKSet(new URL(FIREBASE_JWKS_URL)),
): TokenVerifier {
  return {
    async verify(token) {
      try {
        const { payload } = await jwtVerify(token, keys, {
          issuer: `https://securetoken.google.com/${projectId}`,
          audience: projectId,
          algorithms: ['RS256'],
        });
        if (!payload.sub) throw new Error('token has no subject');
        return { uid: payload.sub, email: typeof payload.email === 'string' ? payload.email : undefined };
      } catch {
        // Deliberately vague: don't tell a caller why a token was rejected.
        throw new AppError(401, 'INVALID_TOKEN', 'Invalid or expired token');
      }
    },
  };
}
