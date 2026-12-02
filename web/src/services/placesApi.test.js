import { afterEach, describe, expect, it, vi } from 'vitest';
import fixture from '../test/fixtures/restaurantsV2.json';

vi.mock('../config', () => ({ config: { useMock: false, rapidApiKey: 'k', geoId: '293928' } }));
import { fetchPlaces } from './placesApi';

const bounds = { ne: { lat: 2, lng: 4 }, sw: { lat: 1, lng: 3 } };
const respond = (body, status = 200) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body }));

describe('fetchPlaces (live v2)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('POSTs geoId and boundingBox, and parses real v2 cards', async () => {
    respond(fixture);
    const places = await fetchPlaces({ type: 'restaurants', bounds });

    const [url, init] = fetch.mock.calls[0];
    expect(url).toContain('/restaurants/v2/list');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toMatchObject({
      geoId: 293928,
      boundingBox: { northEastCorner: { latitude: 2, longitude: 4 }, southWestCorner: { latitude: 1, longitude: 3 } },
    });

    expect(places).toHaveLength(3);
    expect(places[0]).toMatchObject({ id: '1803466', name: '&More by Sheraton', rating: 4.9, reviews: 813, price: '$$ - $$$', cuisines: ['Bar', 'Cafe', 'Gluten free options'] });
    expect(places[0].photo).toMatch(/^https:\/\/.*w=480&h=360/);
    expect(places[0].lat).toBeNull();
  });
  it('parses thousands separators in review counts', async () => {
    respond(fixture);
    const places = await fetchPlaces({ type: 'restaurants', bounds });
    expect(places[1]).toMatchObject({ name: 'Feast', reviews: 1513 });
  });
  it('throws on an errors body returned with HTTP 200', async () => {
    respond({ errors: [{ code: '102', message: 'This resource does not exist.' }] });
    await expect(fetchPlaces({ type: 'restaurants', bounds })).rejects.toThrow(/does not exist/);
  });
  it('surfaces RapidAPI subscription messages', async () => {
    respond({ message: 'You are not subscribed to this API.' });
    await expect(fetchPlaces({ type: 'restaurants', bounds })).rejects.toThrow(/not subscribed/);
  });
  it('maps 429 to a quota message', async () => {
    respond({}, 429);
    await expect(fetchPlaces({ type: 'hotels', bounds })).rejects.toThrow(/quota/i);
  });
});
