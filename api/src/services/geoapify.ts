
import { AppError } from '../errors.js';
import type { Bounds, Place, PlaceType } from '../types.js';

const BASE_URL = 'https://api.geoapify.com/v2/places';
const REQUEST_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_PAGES = 2;

export const CATEGORY_BY_TYPE: Record<PlaceType, string> = {
  restaurants: 'catering.restaurant',
  hotels: 'accommodation.hotel',
  attractions: 'tourism.attraction,tourism.sights',
};

type Props = Record<string, unknown>;
const str = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() ? v.trim() : null;

function splitList(v: unknown): string[] {
  const s = str(v);
  return s
    ? s.split(/[;,]/).map((x) => x.trim().replace(/_/g, ' ')).filter(Boolean)
    : [];
}

/** Map one Geoapify GeoJSON feature to our Place. */
export function featureToPlace(feature: unknown, type: PlaceType): Place | null {
  const f = feature as { properties?: Props } | null;
  const p = f?.properties;
  if (!p) return null;

  const name = str(p.name);
  const providerId = str(p.place_id);
  const lat = Number(p.lat);
  const lng = Number(p.lon);

  if (!name || !providerId || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  const raw = ((p.datasource as { raw?: Props } | undefined)?.raw ?? {}) as Props;
  const contact = (p.contact ?? {}) as Props;

  const website = str(p.website) ?? str(contact.website) ?? str(raw.website);
  const phone = str(contact.phone) ?? str(raw.phone);
  const openingHours = str(p.opening_hours) ?? str(raw.opening_hours);
  const cuisine = splitList(raw.cuisine);
  const address = str(p.address_line2) ?? str(p.formatted);

  return {
    id: `${type}:${providerId}`,
    type,
    name,
    lat,
    lng,
    categories: Array.isArray(p.categories)
      ? p.categories.filter((c): c is string => typeof c === 'string')
      : [],
    address,
    city: str(p.city),
    website,
    phone,
    openingHours,
    cuisine,
    quality: [website, phone, openingHours, address].filter(Boolean).length
      + (cuisine.length ? 1 : 0),
  };
}

export interface TileFetch {
  places: Place[];
  /** True means the configured pagination cap was reached while another page may exist. */
  truncated: boolean;
}

export class ProviderBudgetExceededError extends Error {
  constructor() { super('Daily Geoapify request budget exhausted'); this.name = 'ProviderBudgetExceededError'; }
}

export type BeforeProviderRequest = () => Promise<boolean>;

export interface PlaceProvider {
  fetchTile(
    type: PlaceType,
    bounds: Bounds,
    limit: number,
    signal?: AbortSignal,
    beforeRequest?: BeforeProviderRequest,
  ): Promise<TileFetch>;
}

export class GeoapifyClient implements PlaceProvider {
  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs = REQUEST_TIMEOUT_MS,
    private readonly maxPages = DEFAULT_MAX_PAGES,
  ) {
    if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 10) {
      throw new Error('Geoapify maxPages must be an integer between 1 and 10');
    }
  }

  private async fetchPage(
    url: string,
    signal?: AbortSignal,
  ): Promise<{ features: unknown[]; count: number }> {
    const controller = new AbortController();
    let timedOut = false;

    const onAbort = () => controller.abort();

    if (signal?.aborted) {
      controller.abort();
    } else {
      signal?.addEventListener('abort', onAbort, { once: true });
    }

    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);

    try {
      const res = await this.fetchImpl(url, { signal: controller.signal });

      if (res.status === 429) {
        throw new AppError(
          503,
          'UPSTREAM_RATE_LIMITED',
          'Places provider rate limit reached',
        );
      }

      if (!res.ok) {
        throw new AppError(
          502,
          'UPSTREAM_ERROR',
          `Places provider returned HTTP ${res.status}`,
        );
      }

      const json = await res.json() as { features?: unknown };
      const features = Array.isArray(json.features) ? json.features : [];

      return { features, count: features.length };
    } catch (error) {
      if (timedOut) {
        throw new AppError(
          504,
          'UPSTREAM_TIMEOUT',
          'Places provider request timed out',
        );
      }

      throw error;
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  async fetchTile(
    type: PlaceType,
    b: Bounds,
    limit: number,
    signal?: AbortSignal,
    beforeRequest?: BeforeProviderRequest,
  ): Promise<TileFetch> {
    const baseParams = new URLSearchParams({
      categories: CATEGORY_BY_TYPE[type],
      filter: `rect:${b.west},${b.south},${b.east},${b.north}`,
      limit: String(limit),
      apiKey: this.apiKey,
    });

    const placesById = new Map<string, Place>();
    let truncated = false;

    for (let page = 0; page < this.maxPages; page++) {
      if (signal?.aborted) {
        throw new DOMException('The operation was aborted', 'AbortError');
      }

      const params = new URLSearchParams(baseParams);
      params.set('offset', String(page * limit));

      if (beforeRequest && !(await beforeRequest())) throw new ProviderBudgetExceededError();

      const { features, count } = await this.fetchPage(
        `${BASE_URL}?${params}`,
        signal,
      );

      for (const feature of features) {
        const place = featureToPlace(feature, type);
        if (place) placesById.set(place.id, place);
      }

      // A short page means there are no more results for this query.
      if (count < limit) {
        truncated = false;
        break;
      }

      // A full final permitted page means more results may exist.
      truncated = page === this.maxPages - 1;
    }

    return {
      places: [...placesById.values()],
      truncated,
    };
  }
}
