export const PLACE_TYPES = ['restaurants', 'hotels', 'attractions'] as const;
export type PlaceType = (typeof PLACE_TYPES)[number];

/** Lon/lat rectangle (west, south, east, north), matching Geoapify's `rect:` order. */
export interface Bounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface Place {
  id: string; // `${type}:${providerPlaceId}`; also the wishlist key
  type: PlaceType;
  name: string;
  lat: number;
  lng: number;
  categories: string[];
  address: string | null;
  city: string | null;
  website: string | null;
  phone: string | null;
  openingHours: string | null;
  cuisine: string[];
  /** How many optional fields we have (website, phone, hours, cuisine, address). Used to rank richer places first. */
  quality: number;
}
