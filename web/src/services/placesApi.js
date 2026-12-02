import { config } from '../config';
import mockPlaces from '../data/mockPlaces.json';
import { dedupeById, normalizePlace } from '../utils/places';
import { parseListV2 } from '../utils/tripadvisorV2';

const BASE_URL = 'https://travel-advisor.p.rapidapi.com';

export async function fetchPlaces({ type, bounds, signal }) {
  if (config.useMock) {
    // Demo data is in the old v1 shape (it includes coordinates).
    return dedupeById(mockPlaces.map(normalizePlace).filter(Boolean));
  }
  if (!config.geoId) {
    throw new Error('Set VITE_TA_GEO_ID in .env.local (the Tripadvisor geoId of your city) to load live places.');
  }

  const res = await fetch(`${BASE_URL}/${type}/v2/list?currency=USD&units=km&lang=en_US`, {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      'x-rapidapi-host': 'travel-advisor.p.rapidapi.com',
      'x-rapidapi-key': config.rapidApiKey,
    },
    body: JSON.stringify({
      geoId: Number(config.geoId),
      sort: 'POPULARITY',
      sortOrder: 'desc',
      boundingBox: {
        northEastCorner: { latitude: bounds.ne.lat, longitude: bounds.ne.lng },
        southWestCorner: { latitude: bounds.sw.lat, longitude: bounds.sw.lng },
      },
      updateToken: '',
    }),
  });

  if (res.status === 429) throw new Error('API quota exceeded. Try again later.');
  if (!res.ok) throw new Error(`Could not load places (HTTP ${res.status}).`);

  const json = await res.json();
  // RapidAPI can answer HTTP 200 with an error body, so check the payload too.
  if (json.errors?.length) throw new Error(json.errors[0].message || 'The places API returned an error.');
  if (json.message && !json.data) throw new Error(json.message);

  return dedupeById(parseListV2(json));
}
