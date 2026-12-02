import { describe, expect, it } from 'vitest';
import { nearestTiles, tileBounds, tilesForBounds } from '../src/services/tiles.js';

describe('tiles', () => {
  const deg = 0.05;

  it('covers a viewport with the grid cells it overlaps', () => {
    const tiles = tilesForBounds({ west: 72.83, south: 18.91, east: 72.92, north: 18.96 }, deg);
    // lng 72.83..72.92 crosses a 0.05 boundary at 72.85 and 72.90 -> 3 columns; lat 18.91..18.96 crosses 18.95 -> 2 rows
    expect(tiles).toHaveLength(6);
  });

  it('a point inside tileBounds maps back to that tile', () => {
    const [t] = tilesForBounds({ west: 72.8325, south: 18.9226, east: 72.8325, north: 18.9226 }, deg);
    const b = tileBounds(t!, deg);
    expect(b.west).toBeLessThanOrEqual(72.8325);
    expect(b.east).toBeGreaterThan(72.8325);
    expect(b.south).toBeLessThanOrEqual(18.9226);
    expect(b.north).toBeGreaterThan(18.9226);
    expect(+(b.east - b.west).toFixed(6)).toBe(deg);
  });

  it('nearestTiles keeps the tiles closest to the centre', () => {
    const tiles = tilesForBounds({ west: 72.8, south: 18.9, east: 73.0, north: 19.0 }, deg);
    const picked = nearestTiles(tiles, { lat: 18.95, lng: 72.9 }, deg, 2);
    expect(picked).toHaveLength(2);
    for (const t of picked) {
      const b = tileBounds(t, deg);
      expect(Math.abs((b.west + b.east) / 2 - 72.9)).toBeLessThan(0.08);
    }
  });
});
