
import { beforeEach, describe, expect, it } from 'vitest';
import { clearExploreState, loadExploreState, saveExploreState } from './exploreState';

const createStorage = () => {
  const values = new Map();

  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
};

const validState = {
  viewState: { latitude: 28.6139, longitude: 77.209, zoom: 13 },
  type: 'attractions',
  mobileView: 'map',
  searchedBounds: {
    ne: { lat: 28.7, lng: 77.3 },
    sw: { lat: 28.5, lng: 77.1 },
  },
  latestBounds: {
    ne: { lat: 28.71, lng: 77.31 },
    sw: { lat: 28.51, lng: 77.11 },
  },
  selectedId: 'attractions:abc',
  searchInput: 'Delhi, India',
};

describe('Explore state persistence', () => {
  let storage;

  beforeEach(() => {
    storage = createStorage();
  });

  it('returns null when no state has been saved', () => {
    expect(loadExploreState(storage)).toBeNull();
  });

  it('saves and restores Explore state', () => {
    expect(saveExploreState(validState, storage)).toBe(true);
    expect(loadExploreState(storage)).toEqual(validState);
  });

  it('rejects malformed JSON', () => {
    storage.setItem('tripsavvy:explore:v1', '{invalid json');
    expect(loadExploreState(storage)).toBeNull();
  });

  it('rejects unsupported versions', () => {
    storage.setItem('tripsavvy:explore:v1', JSON.stringify({
      version: 2,
      ...validState,
    }));

    expect(loadExploreState(storage)).toBeNull();
  });

  it('rejects invalid map coordinates', () => {
    storage.setItem('tripsavvy:explore:v1', JSON.stringify({
      version: 1,
      ...validState,
      viewState: { latitude: 200, longitude: 77, zoom: 13 },
    }));

    expect(loadExploreState(storage)).toBeNull();
  });

  it('rejects invalid categories', () => {
    storage.setItem('tripsavvy:explore:v1', JSON.stringify({
      version: 1,
      ...validState,
      type: 'flights',
    }));

    expect(loadExploreState(storage)).toBeNull();
  });

  it('clears the saved state', () => {
    saveExploreState(validState, storage);
    clearExploreState(storage);

    expect(loadExploreState(storage)).toBeNull();
  });

  it('handles unavailable storage', () => {
    expect(loadExploreState(null)).toBeNull();
    expect(saveExploreState(validState, null)).toBe(false);
    expect(() => clearExploreState(null)).not.toThrow();
  });
});
