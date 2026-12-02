import { apiFetch } from './apiClient';

const enc = encodeURIComponent;

export const fetchWishlistIds = (token) => apiFetch('/api/wishlist/ids', { token }).then((r) => r.ids);
export const fetchWishlist = (token, { limit = 100, offset = 0 } = {}) => apiFetch('/api/wishlist', { token, params: { limit, offset } });
export const addToWishlist = (token, placeId) => apiFetch(`/api/wishlist/${enc(placeId)}`, { method: 'PUT', token });
export const removeFromWishlist = (token, placeId) => apiFetch(`/api/wishlist/${enc(placeId)}`, { method: 'DELETE', token });
