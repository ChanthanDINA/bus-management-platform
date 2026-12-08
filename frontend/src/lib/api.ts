const API_BASE = import.meta.env.VITE_API_BASE ?? '/api/v1';
let tokenKey = 'bmp_token';

/** The passenger site keeps its own sign-in, separate from the staff console. */
export const setSessionKey = (key: string) => { tokenKey = key; };
const DEFAULT_TIMEOUT_MS = 15_000;

/** Fired whenever the API rejects the session, so the shell can sign out. */
export const UNAUTHORIZED_EVENT = 'bmp:unauthorized';

export const session = {
  token: () => localStorage.getItem(tokenKey),
  save: (token: string) => localStorage.setItem(tokenKey, token),
  clear: () => localStorage.removeItem(tokenKey),
};

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

/** FastAPI returns `detail` as a string, or as a list of validation errors. */
function readDetail(body: unknown): string | undefined {
  if (!body || typeof body !== 'object' || !('detail' in body)) return undefined;
  const detail = (body as { detail: unknown }).detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => (item && typeof item === 'object' && 'msg' in item ? String(item.msg) : ''))
      .filter(Boolean)
      .join('; ');
  }
  return undefined;
}

export async function request<T>(path: string, init: RequestInit = {}, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body) headers.set('Content-Type', 'application/json');
  const token = session.token();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  try {
    const response = await fetch(`${API_BASE}${path}`, { ...init, headers, signal: controller.signal });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401 && token) {
        session.clear();
        window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      }
      throw new ApiError(readDetail(body) ?? `Request failed (${response.status})`, response.status);
    }
    return body as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('The server took too long to respond. Please try again.', 408);
    }
    throw new ApiError('Unable to reach the BMP API. Check your network connection.', 0);
  } finally {
    window.clearTimeout(timer);
  }
}

/** Readiness probe (API + database). Health routes live outside /api/v1. */
export async function checkReady(): Promise<boolean> {
  try {
    const origin = new URL(API_BASE, window.location.origin).origin;
    const response = await fetch(`${origin}/health/ready`, { cache: 'no-store' });
    return response.ok;
  } catch {
    return false;
  }
}
