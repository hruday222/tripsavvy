
import { type JWTVerifyGetKey, createRemoteJWKSet, jwtVerify } from 'jose';
import { AppError } from './errors.js';

export interface AuthUser {
  uid: string;
  email?: string;
}

export interface TokenVerifier {
  verify(token: string): Promise<AuthUser>;
}

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const INVALID_TOKEN_CODES = new Set([
  'ERR_JWT_CLAIM_VALIDATION_FAILED',
  'ERR_JWT_EXPIRED',
  'ERR_JWT_INVALID',
  'ERR_JWS_INVALID',
  'ERR_JWS_SIGNATURE_VERIFICATION_FAILED',
  'ERR_JWKS_NO_MATCHING_KEY',
]);

function errorCode(error: unknown): string | undefined {
  if (
    typeof error === 'object'
    && error !== null
    && 'code' in error
    && typeof error.code === 'string'
  ) {
    return error.code;
  }

  return undefined;
}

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

        if (!payload.sub) {
          throw new AppError(401, 'INVALID_TOKEN', 'Invalid or expired token');
        }

        return {
          uid: payload.sub,
          email: typeof payload.email === 'string' ? payload.email : undefined,
        };
      } catch (error) {
        if (error instanceof AppError) {
          throw error;
        }

        const code = errorCode(error);

        if (code && INVALID_TOKEN_CODES.has(code)) {
          throw new AppError(
            401,
            'INVALID_TOKEN',
            'Invalid or expired token',
          );
        }

        // Network failures and JWKS retrieval failures are infrastructure errors.
        throw new AppError(
          503,
          'AUTH_PROVIDER_UNAVAILABLE',
          'Authentication provider is temporarily unavailable',
        );
      }
    },
  };
}
