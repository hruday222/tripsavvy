
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { createFirebaseVerifier } from '../src/auth.js';

const PROJECT = 'demo-project';
let privateKey: CryptoKey;
let wrongKey: CryptoKey;
let verifier: ReturnType<typeof createFirebaseVerifier>;

const sign = (
  opts: {
    key?: CryptoKey;
    iss?: string;
    aud?: string;
    exp?: string | number;
    sub?: string;
  } = {},
) =>
  new SignJWT({ email: 'a@b.com' })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setSubject(opts.sub ?? 'user-123')
    .setIssuer(opts.iss ?? `https://securetoken.google.com/${PROJECT}`)
    .setAudience(opts.aud ?? PROJECT)
    .setIssuedAt()
    .setExpirationTime(opts.exp ?? '1h')
    .sign(opts.key ?? privateKey);

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  wrongKey = (await generateKeyPair('RS256')).privateKey;

  const jwk = {
    ...(await exportJWK(pair.publicKey)),
    kid: 'k1',
    alg: 'RS256',
    use: 'sig',
  };

  verifier = createFirebaseVerifier(
    PROJECT,
    createLocalJWKSet({ keys: [jwk] }),
  );
});

describe('createFirebaseVerifier', () => {
  it('accepts a valid token and returns uid + email', async () => {
    await expect(verifier.verify(await sign())).resolves.toEqual({
      uid: 'user-123',
      email: 'a@b.com',
    });
  });

  it.each([
    ['expired', () => sign({ exp: Math.floor(Date.now() / 1000) - 60 })],
    ['wrong audience (another Firebase project)', () => sign({ aud: 'other-project' })],
    ['wrong issuer', () => sign({ iss: 'https://evil.example.com' })],
    ['signed with a different key', () => sign({ key: wrongKey })],
  ])('rejects a token that is %s with a generic 401', async (_name, make) => {
    await expect(verifier.verify(await make())).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_TOKEN',
    });
  });

  it('rejects garbage as an invalid token', async () => {
    await expect(verifier.verify('not-a-jwt')).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_TOKEN',
    });
  });

  it('reports JWKS/network infrastructure failures as 503', async () => {
    const unavailableVerifier = createFirebaseVerifier(
      PROJECT,
      async () => {
        throw new TypeError('fetch failed');
      },
    );

    await expect(unavailableVerifier.verify(await sign())).rejects.toMatchObject({
      status: 503,
      code: 'AUTH_PROVIDER_UNAVAILABLE',
    });
  });
});
