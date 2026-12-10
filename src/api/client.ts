/**
 * TradeMate HTTP client.
 *
 * - Sends the app headers (X-App-Platform, X-App-Version, Authorization) on every call.
 * - Unwraps the `{ success, data, error, meta }` envelope; failures throw a typed `ApiError`.
 * - On 401 TOKEN_EXPIRED it refreshes once (single flight: concurrent requests wait for the
 *   same refresh), stores the rotated refresh token, and retries the request.
 * - 426 APP_UPDATE_REQUIRED, ACCOUNT_SUSPENDED and dead sessions are broadcast via `apiEvents`.
 * - 429 RATE_LIMITED waits for Retry-After (capped) and retries once.
 */
import { APP_VERSION, BASE_URL, PLATFORM } from './config';
import { apiEvents } from './events';
import { secureStore } from './secureStore';

export type FieldIssue = { path: string; message: string };

export type Pagination = { nextCursor?: string | null; hasMore: boolean };

export type Meta = {
  requestId?: string;
  pagination?: Pagination;
  counts?: Record<string, number>;
  [k: string]: unknown;
};

export type ApiResult<T> = { data: T; meta: Meta };

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
    public details?: unknown,
    public requestId?: string,
    /** Seconds from `Retry-After` on 429s (code limits etc.). */
    public retryAfterSec?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Validation problems keyed by field path (from `error.details[]`). */
  get fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    if (Array.isArray(this.details)) {
      for (const d of this.details as FieldIssue[]) {
        if (d && typeof d.path === 'string' && !out[d.path]) out[d.path] = d.message;
      }
    }
    return out;
  }
}

const SESSION_ENDED = ['REFRESH_TOKEN_INVALID', 'REFRESH_TOKEN_REUSED', 'ACCOUNT_DELETED'];
/** Our access token isn't accepted: refresh once, and if that fails the session is over. */
const TOKEN_REJECTED = ['TOKEN_EXPIRED', 'TOKEN_INVALID', 'UNAUTHENTICATED'];
const TIMEOUT_MS = 20000;
const MAX_RETRY_AFTER_S = 30;

/* ---------- Tokens ---------- */

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

export type AuthTokens = { accessToken: string; refreshToken: string };

export const session = {
  hasAccessToken: () => !!accessToken,
  async save(t: AuthTokens) {
    accessToken = t.accessToken;
    await secureStore.setRefreshToken(t.refreshToken);
  },
  async clear() {
    accessToken = null;
    await secureStore.clearRefreshToken();
  },
};

/** Single-flight refresh. Resolves true when a fresh access token is in memory. */
export function refreshSession(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const refreshToken = await secureStore.getRefreshToken();
    if (!refreshToken) return false;
    try {
      const { data } = await send<AuthTokens>('POST', '/auth/refresh', { body: { refreshToken }, auth: false });
      await session.save(data); // the refresh token rotates every time
      return true;
    } catch (e) {
      if (e instanceof ApiError && SESSION_ENDED.includes(e.code)) {
        await session.clear();
        apiEvents.emit({ type: 'signedOut', reason: e.code });
      }
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/* ---------- Requests ---------- */

type Query = Record<string, string | number | boolean | null | undefined>;

export type RequestOptions = {
  query?: Query;
  body?: unknown;
  headers?: Record<string, string>;
  /** Attach the bearer token (default true). */
  auth?: boolean;
  signal?: AbortSignal;
};

function buildUrl(path: string, query?: Query) {
  const qs = Object.entries(query ?? {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${BASE_URL}${path}${qs ? `?${qs}` : ''}`;
}

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

async function send<T>(method: string, path: string, opts: RequestOptions = {}, attempt = 0): Promise<ApiResult<T>> {
  const auth = opts.auth !== false;

  // Queue behind an in-flight refresh; refresh up front if we only hold a refresh token.
  if (auth && refreshing) await refreshing;
  if (auth && !accessToken) await refreshSession();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  opts.signal?.addEventListener('abort', () => controller.abort());

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'X-App-Platform': PLATFORM,
        'X-App-Version': APP_VERSION,
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(auth && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...opts.headers,
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    if (opts.signal?.aborted) throw new ApiError('ABORTED', 'Request cancelled.', 0);
    if (controller.signal.aborted) throw new ApiError('TIMEOUT', 'TradeMate is taking too long to respond. Please try again.', 0);
    throw new ApiError('NETWORK_ERROR', 'Can’t reach TradeMate. Check your connection and try again.', 0);
  } finally {
    clearTimeout(timer);
  }

  let json: any = null;
  try {
    json = res.status === 204 ? { success: true, data: null, error: null, meta: {} } : await res.json();
  } catch {
    throw new ApiError('BAD_RESPONSE', 'Something went wrong. Please try again.', res.status);
  }

  if (json?.success) return { data: json.data as T, meta: json.meta ?? {} };

  const err = json?.error ?? {};
  const retryAfter = Number(res.headers.get('Retry-After')) || undefined;
  const error = new ApiError(
    err.code ?? `HTTP_${res.status}`,
    err.message ?? 'Something went wrong. Please try again.',
    res.status,
    err.details,
    json?.meta?.requestId,
    retryAfter,
  );

  if (res.status === 401 && auth && TOKEN_REJECTED.includes(error.code)) {
    accessToken = null;
    if (attempt === 0 && (await refreshSession())) return send<T>(method, path, opts, attempt + 1);
    // No usable session left (refresh failed or was rejected): back to Welcome.
    if (error.code !== 'TOKEN_EXPIRED' || !(await secureStore.getRefreshToken())) {
      await session.clear();
      apiEvents.emit({ type: 'signedOut', reason: error.code });
    }
  }
  if (error.code === 'ROLE_NOT_ALLOWED') apiEvents.emit({ type: 'roleNotAllowed', message: error.message });
  if (res.status === 426 || error.code === 'APP_UPDATE_REQUIRED') {
    const d = (error.details ?? {}) as { storeUrl?: string };
    apiEvents.emit({ type: 'updateRequired', storeUrl: d.storeUrl, message: error.message });
  }
  if (error.code === 'ACCOUNT_SUSPENDED') apiEvents.emit({ type: 'suspended', message: error.message });
  if (SESSION_ENDED.includes(error.code)) {
    await session.clear();
    apiEvents.emit({ type: 'signedOut', reason: error.code });
  }
  // General throttling: wait and retry once. Code limits (OTP_SEND_LIMIT, OTP_TOO_MANY_ATTEMPTS) are shown
  // to the user instead – retrying them automatically would resend a code or burn an attempt.
  if (res.status === 429 && error.code === 'RATE_LIMITED' && attempt === 0 && (retryAfter ?? 2) <= MAX_RETRY_AFTER_S) {
    const wait = retryAfter ?? 2;
    await sleep(wait * 1000);
    return send<T>(method, path, opts, attempt + 1);
  }
  throw error;
}

export const api = {
  get: <T>(path: string, query?: Query, opts?: RequestOptions) => send<T>('GET', path, { ...opts, query }),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) => send<T>('POST', path, { ...opts, body: body ?? {} }),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) => send<T>('PUT', path, { ...opts, body: body ?? {} }),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) => send<T>('PATCH', path, { ...opts, body: body ?? {} }),
  del: <T>(path: string, body?: unknown, opts?: RequestOptions) => send<T>('DELETE', path, { ...opts, body }),
};

/** Human-readable message for any thrown value (adds the wait time to 429s). */
export function errorMessage(e: unknown) {
  if (e instanceof ApiError) {
    if (e.status === 429 && e.retryAfterSec) {
      const wait = e.retryAfterSec >= 90 ? `${Math.ceil(e.retryAfterSec / 60)} minutes` : `${e.retryAfterSec} seconds`;
      return `${e.message} Try again in ${wait}.`;
    }
    return e.message;
  }
  return 'Something went wrong. Please try again.';
}
