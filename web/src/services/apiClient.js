import { config } from '../config';

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const FRIENDLY = {
  401: 'Please sign in again.',
  429: 'Too many requests. Wait a moment and try again.',
};

/**
 * Thin fetch wrapper for the Trip Savvy API.
 * `token` is optional: public endpoints (places) send no Authorization header.
 * Resolves to parsed JSON, or null for 204.
 */
export async function apiFetch(path, { method = 'GET', params, token, signal } = {}) {
  const qs = params ? `?${new URLSearchParams(params)}` : '';
  let res;
  try {
    res = await fetch(`${config.apiUrl}${path}${qs}`, {
      method,
      signal,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server. Check your connection and try again.');
  }

  if (res.status === 204) return null;

  let body = null;
  try {
    body = await res.json();
  } catch {
    // non-JSON body (proxy error page etc.); handled below
  }

  if (!res.ok) {
    const e = body?.error;
    throw new ApiError(res.status, e?.code ?? 'HTTP_ERROR', FRIENDLY[res.status] ?? e?.message ?? `Request failed (HTTP ${res.status}).`);
  }
  return body;
}
