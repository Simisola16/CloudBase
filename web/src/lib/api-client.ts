export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://localhost:4000/v1';

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

const SESSION_TOKEN_KEY = 'cb_tab_access_token';
const SESSION_HINT_KEY = 'cb_has_session';
const IMPERSONATION_KEY = 'cb_admin_impersonation';
let inMemoryAccessToken: string | null = null;
let activeOrgId: string | null = null;

export interface ImpersonationState {
  adminToken: string | null;
  adminEmail: string;
  adminName: string;
  adminOrgId: string | null;
  targetUserId: string;
  targetEmail: string;
  targetName: string;
  returnPath: string;
  startedAt: string;
}

export function getImpersonationState(): ImpersonationState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(IMPERSONATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ImpersonationState;
    return parsed && parsed.targetUserId ? parsed : null;
  } catch {
    return null;
  }
}

export function setImpersonationState(state: ImpersonationState | null) {
  if (typeof window === 'undefined') return;
  try {
    if (state) window.sessionStorage.setItem(IMPERSONATION_KEY, JSON.stringify(state));
    else window.sessionStorage.removeItem(IMPERSONATION_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function isImpersonating(): boolean {
  return Boolean(getImpersonationState());
}

export function setHasSessionHint(active: boolean) {
  if (typeof window !== 'undefined') {
    try {
      if (active) window.localStorage.setItem(SESSION_HINT_KEY, '1');
      else window.localStorage.removeItem(SESSION_HINT_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }
}

export function hasSessionHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
  if (typeof window !== 'undefined') {
    try {
      if (token) window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
      else window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }
}

export function getAccessToken(): string | null {
  if (inMemoryAccessToken) return inMemoryAccessToken;
  if (typeof window !== 'undefined') {
    try {
      inMemoryAccessToken = window.sessionStorage.getItem(SESSION_TOKEN_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }
  return inMemoryAccessToken;
}

export function setActiveOrganizationId(orgId: string | null) {
  activeOrgId = orgId;
  if (typeof window !== 'undefined') {
    if (orgId) window.localStorage.setItem('cb_org_id', orgId);
    else window.localStorage.removeItem('cb_org_id');
  }
}

export function getActiveOrganizationId(): string | null {
  if (activeOrgId) return activeOrgId;
  if (typeof window !== 'undefined') {
    activeOrgId = window.localStorage.getItem('cb_org_id');
  }
  return activeOrgId;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  organizationId?: string | null;
  skipAuthRetry?: boolean;
}

export async function apiRequest<T = any>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'cloudbase',
    ...(options.headers ?? {}),
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const skipDefaultOrg = path.startsWith('/auth/') || path.startsWith('/admin/');
  const org =
    options.organizationId !== undefined
      ? options.organizationId
      : skipDefaultOrg
        ? null
        : getActiveOrganizationId();
  if (org) {
    headers['X-Organization-Id'] = org;
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      credentials: 'include',
    });
  } catch {
    throw new ApiClientError('NETWORK_ERROR', 'Unable to connect to the Database Orbit API.', 0);
  }

  if (res.status === 401 && !options.skipAuthRetry && !path.startsWith('/auth/') && !isImpersonating()) {
    try {
      const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'X-Requested-With': 'cloudbase' },
        credentials: 'include',
      });
      if (refreshRes.ok) {
        const refreshed = await refreshRes.json();
        if (refreshed?.data?.accessToken) {
          setAccessToken(refreshed.data.accessToken);
          return apiRequest<T>(path, { ...options, skipAuthRetry: true });
        }
      }
    } catch {
      // Refresh failed; fall through to 401 error
    }
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = json?.error ?? {};
    throw new ApiClientError(
      err.code || 'REQUEST_FAILED',
      err.message || `Request failed with status ${res.status}`,
      res.status,
      err.details,
    );
  }
  return (json?.data !== undefined ? json.data : json) as T;
}

/**
 * Authenticated binary download (e.g., PDF invoices) with automatic token refresh retry.
 */
export async function apiDownloadBlob(
  path: string,
  options: { organizationId?: string | null; skipAuthRetry?: boolean } = {},
): Promise<{ blob: Blob; filename: string }> {
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const headers: Record<string, string> = {
    Accept: 'application/pdf, application/octet-stream',
    'X-Requested-With': 'cloudbase',
  };
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const skipDefaultOrg = path.startsWith('/auth/') || path.startsWith('/admin/');
  const org =
    options.organizationId !== undefined
      ? options.organizationId
      : skipDefaultOrg
        ? null
        : getActiveOrganizationId();
  if (org) headers['X-Organization-Id'] = org;

  const res = await fetch(url, { method: 'GET', headers, credentials: 'include' });
  if (res.status === 401 && !options.skipAuthRetry && !isImpersonating()) {
    try {
      const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'X-Requested-With': 'cloudbase' },
        credentials: 'include',
      });
      if (refreshRes.ok) {
        const refreshed = await refreshRes.json();
        if (refreshed?.data?.accessToken) {
          setAccessToken(refreshed.data.accessToken);
          return apiDownloadBlob(path, { ...options, skipAuthRetry: true });
        }
      }
    } catch {
      // Fall through to error handling
    }
  }
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    const err = json?.error ?? {};
    throw new ApiClientError(
      err.code || 'DOWNLOAD_FAILED',
      err.message || `Download failed with status ${res.status}`,
      res.status,
    );
  }
  const cd = res.headers.get('content-disposition') ?? '';
  const match = cd.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || 'CloudBase-Invoice.pdf';
  const blob = await res.blob();
  return { blob, filename };
}
