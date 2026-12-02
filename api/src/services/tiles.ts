import type { Bounds } from '../types.js';

export interface Tile {
  x: number;
  y: number;
}

export const tileKey = (t: Tile): string => `${t.x}:${t.y}`;

/** All grid cells (size `deg` degrees) overlapping `b`. Grid origin is (-180, -90). */
export function tilesForBounds(b: Bounds, deg: number): Tile[] {
  const x0 = Math.floor((b.west + 180) / deg);
  const x1 = Math.floor((b.east + 180) / deg);
  const y0 = Math.floor((b.south + 90) / deg);
  const y1 = Math.floor((b.north + 90) / deg);
  const tiles: Tile[] = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) tiles.push({ x, y });
  return tiles;
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

export function tileBounds(t: Tile, deg: number): Bounds {
  return {
    west: round(t.x * deg - 180),
    east: round((t.x + 1) * deg - 180),
    south: round(t.y * deg - 90),
    north: round((t.y + 1) * deg - 90),
  };
}

/** Closest `max` tiles to the viewport centre, so a wide view loads the middle first. */
export function nearestTiles(tiles: Tile[], center: { lat: number; lng: number }, deg: number, max: number): Tile[] {
  const dist = (t: Tile) => {
    const b = tileBounds(t, deg);
    return Math.hypot((b.west + b.east) / 2 - center.lng, (b.south + b.north) / 2 - center.lat);
  };
  return [...tiles].sort((a, b) => dist(a) - dist(b)).slice(0, max);
}
