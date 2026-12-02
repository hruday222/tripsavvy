
const STORAGE_KEY = 'tripsavvy:explore:v1';

const VALID_TYPES = new Set(['restaurants', 'hotels', 'attractions']);
const VALID_MOBILE_VIEWS = new Set(['list', 'map']);

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isValidPoint(point) {
  return point
    && isFiniteNumber(point.lat)
    && isFiniteNumber(point.lng)
    && point.lat >= -90
    && point.lat <= 90
    && point.lng >= -180
    && point.lng <= 180;
}

function isValidBounds(bounds) {
  return bounds
    && isValidPoint(bounds.ne)
    && isValidPoint(bounds.sw)
    && bounds.ne.lat > bounds.sw.lat
    && bounds.ne.lng > bounds.sw.lng;
}

function isValidViewState(viewState) {
  return viewState
    && isFiniteNumber(viewState.latitude)
    && isFiniteNumber(viewState.longitude)
    && isFiniteNumber(viewState.zoom)
    && viewState.latitude >= -90
    && viewState.latitude <= 90
    && viewState.longitude >= -180
    && viewState.longitude <= 180
    && viewState.zoom >= 0
    && viewState.zoom <= 22;
}

function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function loadExploreState(storage = getStorage()) {
  if (!storage) return null;

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const saved = JSON.parse(raw);

    if (
      !saved
      || saved.version !== 1
      || !isValidViewState(saved.viewState)
      || !VALID_TYPES.has(saved.type)
      || !VALID_MOBILE_VIEWS.has(saved.mobileView)
      || (saved.searchedBounds != null && !isValidBounds(saved.searchedBounds))
      || (saved.latestBounds != null && !isValidBounds(saved.latestBounds))
      || (saved.selectedId != null && typeof saved.selectedId !== 'string')
      || typeof saved.searchInput !== 'string'
    ) {
      return null;
    }

    return {
      viewState: saved.viewState,
      type: saved.type,
      mobileView: saved.mobileView,
      searchedBounds: saved.searchedBounds,
      latestBounds: saved.latestBounds,
      selectedId: saved.selectedId,
      searchInput: saved.searchInput,
    };
  } catch {
    return null;
  }
}

export function saveExploreState(state, storage = getStorage()) {
  if (!storage) return false;

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1,
      ...state,
    }));
    return true;
  } catch {
    return false;
  }
}

export function clearExploreState(storage = getStorage()) {
  if (!storage) return;

  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Storage may be unavailable or disabled.
  }
}
