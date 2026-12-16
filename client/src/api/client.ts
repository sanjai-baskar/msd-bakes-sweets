import { AuthUser, useAuthStore } from '../store/authStore';

function normalizeApiBase(raw?: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '/api/v1';
  if (trimmed.endsWith('/api/v1')) return trimmed;
  return `${trimmed}/api/v1`;
}

export const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL);

// Origin of the backend when VITE_API_URL is an absolute URL (e.g. Render/Railway in production).
// Empty string when using a relative API path (local dev proxy or same-origin deployment).
export const API_ORIGIN = (() => {
  if (/^https?:\/\//i.test(API_BASE)) {
    try {
      return new URL(API_BASE).origin;
    } catch {
      return '';
    }
  }
  return '';
})();

// Backend media URLs (uploaded product images, payment proofs) are returned as
// relative `/api/v1/...` paths. When the frontend is hosted on a different
// origin (Vercel), prefix them with the API origin so they resolve correctly.
export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url) || url.startsWith('//')) return url;
  // Only backend-served media (/api/...) needs the API origin prefix.
  // Frontend public assets (e.g. /images/*.svg) must stay on the current origin.
  if (url.startsWith('/api/') && API_ORIGIN) return `${API_ORIGIN}${url}`;
  return url;
}

export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

let refreshPromise: Promise<string | null> | null = null;

export async function refreshSession(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include'
      });
      if (!res.ok) {
        useAuthStore.getState().clearSession();
        return null;
      }
      const json = (await res.json()) as {
        data: { accessToken: string; user: AuthUser };
      };
      useAuthStore.getState().setSession(json.data.accessToken, json.data.user);
      return json.data.accessToken;
    } catch {
      useAuthStore.getState().clearSession();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {}
): Promise<T> {
  const { skipAuthRefresh, headers: customHeaders, body, ...rest } = options;
  const token = useAuthStore.getState().accessToken;

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(customHeaders as Record<string, string>),
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };

  let res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers,
    body,
    credentials: 'include'
  });

  if (res.status === 401 && !skipAuthRefresh && !path.startsWith('/auth/')) {
    const newToken = await refreshSession();
    if (newToken) {
      res = await fetch(`${API_BASE}${path}`, {
        ...rest,
        headers: {
          ...headers,
          Authorization: `Bearer ${newToken}`
        },
        body,
        credentials: 'include'
      });
    }
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = json?.error || {};
    throw new ApiError(
      res.status,
      err.code || 'INTERNAL',
      err.message || `Request failed (${res.status})`,
      err.fields
    );
  }

  return json.data as T;
}

export async function apiFetchWithMeta<T, M = Record<string, unknown>>(
  path: string,
  options: RequestInit = {}
): Promise<{ data: T; meta: M }> {
  const token = useAuthStore.getState().accessToken;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };

  let res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include'
  });

  if (res.status === 401 && !path.startsWith('/auth/')) {
    const newToken = await refreshSession();
    if (newToken) {
      res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: { ...headers, Authorization: `Bearer ${newToken}` },
        credentials: 'include'
      });
    }
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = json?.error || {};
    throw new ApiError(
      res.status,
      err.code || 'INTERNAL',
      err.message || `Request failed (${res.status})`,
      err.fields
    );
  }

  return { data: json.data as T, meta: json.meta as M };
}
