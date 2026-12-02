import { describe, expect, it } from 'vitest';
import fixture from '../test/fixtures/v2List.json';
import { normalizeV2Card, parseV2List } from './placesV2';

describe('parseV2List', () => {
  const places = parseV2List(fixture);

  it('extracts one place per card and ignores the "Show more" button section', () => {
    expect(places).toHaveLength(3);
  });
  it('maps the first real card from the API sample', () => {
    expect(places[0]).toMatchObject({
      id: '1803466',
      name: '&More by Sheraton', // leading "1. " stripped
      rating: 4.9,
      reviews: 813,
      price: '$$ - $$$',
      cuisines: ['Bar', 'Cafe', 'Gluten free options'],
      lat: null,
      lng: null,
    });
    expect(places[0].photo).toMatch(/^https:\/\/dynamic-media-cdn\.tripadvisor\.com\/.*w=600&h=400/);
  });
  it('parses review counts with thousands separators', () => {
    expect(places.some((p) => p.reviews >= 1000)).toBe(true);
  });
  it('throws on a payload that is not a v2 list', () => {
    expect(() => parseV2List({})).toThrow();
  });
  it('skips cards without an id or title', () => {
    expect(normalizeV2Card({ cardTitle: { string: 'x' } })).toBeNull();
  });
});
