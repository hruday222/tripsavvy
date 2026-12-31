import { pino } from 'pino';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import type { PlacesService } from '../src/services/placesService.js';

const result = { data: [], meta: { total: 0, limit: 100, offset: 0, tilesFetched: 0, tilesFailed: 0, tilesPending: 0, truncatedTiles: 0, providerPaused: false } };

function build(overrides: { ping?: () => Promise<void>; getPlaces?: PlacesService['getPlaces'] } = {}) {
  const getPlaces = overrides.getPlaces ?? vi.fn().mockResolvedValue(result);
  const app = createApp({
    logger: pino({ level: 'silent' }),
    corsOrigins: ['http://localhost:5173'],
    placesService: { getPlaces },
    wishlistRepo: { add: async () => undefined, remove: async () => undefined, ids: async () => [], list: async () => ({ rows: [], total: 0 }) },
    verifier: { verify: async () => ({ uid: 'u1' }) },
    ping: overrides.ping ?? (async () => undefined),
  });
  return { app, getPlaces };
}

const valid = '/api/places?type=restaurants&west=72.8&south=18.9&east=72.9&north=19.0';

describe('GET /api/places', () => {
  it('parses and forwards a valid query with defaults', async () => {
    const { app, getPlaces } = build();
    const res = await request(app).get(valid).expect(200);
    expect(res.body.meta.total).toBe(0);
    expect(getPlaces).toHaveBeenCalledWith({
      type: 'restaurants', bounds: { west: 72.8, south: 18.9, east: 72.9, north: 19 }, limit: 100, offset: 0,
    });
  });


  it('forwards a supplied centre and pagination parameters', async () => {
    const { app, getPlaces } = build();
    await request(app).get(`${valid}&limit=200&offset=200&centerLat=19.05&centerLng=72.87`).expect(200);
    expect(getPlaces).toHaveBeenCalledWith({
      type: 'restaurants', bounds: { west: 72.8, south: 18.9, east: 72.9, north: 19 },
      limit: 200, offset: 200, center: { lat: 19.05, lng: 72.87 },
    });
  });

  it.each([
    ['unknown type', '/api/places?type=bars&west=1&south=1&east=2&north=2'],
    ['missing bounds', '/api/places?type=hotels'],
    ['inverted bounds', '/api/places?type=hotels&west=2&south=1&east=1&north=2'],
    ['too large an area', '/api/places?type=hotels&west=70&south=10&east=75&north=15'],
    ['limit too high', `${valid}&limit=5000`],
    ['centre coordinates must be paired', `${valid}&centerLat=19.05`],
    ['invalid centre latitude', `${valid}&centerLat=91&centerLng=72.85`],
  ])('rejects %s with 400 and a structured error', async (_name, url) => {
    const { app } = build();
    const res = await request(app).get(url).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('turns provider failures into safe JSON errors without leaking internals', async () => {
    const { app } = build({ getPlaces: async () => { throw new Error('secret db password'); } });
    const res = await request(app).get(valid).expect(500);
    expect(res.body.error.code).toBe('INTERNAL');
    expect(JSON.stringify(res.body)).not.toContain('secret');
    expect(res.body.error.requestId).toBeTruthy();
  });
});

describe('platform endpoints', () => {
  it('health reports ok / degraded depending on the database', async () => {
    await request(build().app).get('/health').expect(200, { status: 'ok' });
    const down = build({ ping: async () => { throw new Error('down'); } });
    await request(down.app).get('/health').expect(503);
  });
  it('echoes a request id and 404s unknown routes', async () => {
    const res = await request(build().app).get('/nope').set('x-request-id', 'trace-1').expect(404);
    expect(res.headers['x-request-id']).toBe('trace-1');
  });
});
