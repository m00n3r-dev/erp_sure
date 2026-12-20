/**
 * Thin fetch wrapper every query/mutation goes through.
 *
 * Sends cookies (session auth) and JSON, unwraps the response, and turns
 * non-2xx into a typed ApiError that TanStack Query surfaces as `error`.
 */

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

// Default: same-origin '/api' (proxied to the API in dev, reverse-proxied in
// prod). Set VITE_API_URL to talk to the API directly instead.
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    credentials: 'include', // send the session cookie
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  if (!res.ok) {
    const message = await res
      .json()
      .then((body) => (typeof body?.message === 'string' ? body.message : undefined))
      .catch(() => undefined);
    throw new ApiError(res.status, message ?? `Request failed: ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
};
