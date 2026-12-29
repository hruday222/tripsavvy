/** Increment when the provider category set changes so cached tiles refresh. */
export const CATEGORY_VERSION = 1;

/** Empty provider results are rechecked more frequently than populated tiles. */
export const EMPTY_TILE_TTL_MS = 24 * 60 * 60 * 1000;
