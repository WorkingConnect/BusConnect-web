import { decodeTokenUnsafe, isExpired } from './jwt';
import { ACCESS_COOKIE, REFRESH_COOKIE, type AuthSession, type AuthUser } from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000/api';

// 30 days — matches the old Supabase refresh-token cookie's practical
// lifetime; the refresh token's own JWT exp (jwt.refreshTtl server-side) is
// what actually governs whether it still works, this is just how long the
// browser keeps offering it.
const REFRESH_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
const ACCESS_COOKIE_MAX_AGE = 60 * 60;

export interface CookieAdapter {
  get(name: string): string | undefined;
  set(name: string, value: string, maxAgeSeconds: number): void;
  remove(name: string): void;
}

function sessionFromTokens(accessToken: string, refreshToken: string): AuthSession {
  const claims = decodeTokenUnsafe(accessToken);
  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    // email/user_metadata are never populated by our phone+password-only
    // auth system (no OAuth) — every real consumer reads session.user.id;
    // the couple of call sites that read .email/.user_metadata already
    // treat both as optional fallbacks behind BusConnect-api's own
    // /me/profile (see use-identity.ts).
    user: { id: claims?.sub ?? '', email: null, phone: null, user_metadata: {} },
  };
}

interface ApiResult<T> {
  data: T | null;
  error: { message: string } | null;
}

async function apiPost<T>(path: string, body: unknown, accessToken?: string): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { data: null, error: { message: json.message ?? res.statusText } };
    return { data: json as T, error: null };
  } catch (e) {
    return { data: null, error: { message: (e as Error).message } };
  }
}

const AUTH_CHANGE_EVENT = 'bc-auth-change';

function broadcastAuthChange(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

/**
 * Replaces the Supabase JS client's `.auth` surface with one backed by
 * BusConnect-api's own JWT endpoints (see AuthController) — same method
 * names/shapes the ~100 consuming files already call, so almost none of
 * them needed to change; only lib/supabase/{client,server}.ts (this
 * factory's two callers) and proxy.ts (the middleware) had to be rewritten.
 *
 * Session storage: two plain (non-httpOnly) cookies, same as Supabase's own
 * cookie-based session — the browser client needs to read/write them
 * directly, which an httpOnly cookie would block.
 */
export function createAuthClient(cookies: CookieAdapter) {
  function persist(accessToken: string, refreshToken: string): void {
    cookies.set(ACCESS_COOKIE, accessToken, ACCESS_COOKIE_MAX_AGE);
    cookies.set(REFRESH_COOKIE, refreshToken, REFRESH_COOKIE_MAX_AGE);
    broadcastAuthChange();
  }
  function clear(): void {
    cookies.remove(ACCESS_COOKIE);
    cookies.remove(REFRESH_COOKIE);
    broadcastAuthChange();
  }

  async function getSession(): Promise<{ data: { session: AuthSession | null } }> {
    const accessToken = cookies.get(ACCESS_COOKIE);
    const refreshToken = cookies.get(REFRESH_COOKIE);
    if (!accessToken || !refreshToken) return { data: { session: null } };

    const claims = decodeTokenUnsafe(accessToken);
    if (claims && !isExpired(claims)) {
      return { data: { session: sessionFromTokens(accessToken, refreshToken) } };
    }

    // Access token missing/expired locally — exchange the refresh token for
    // a fresh pair, mirroring Supabase's own transparent-refresh behavior.
    const { data } = await apiPost<{ accessToken: string; refreshToken: string }>('/auth/refresh', { refreshToken });
    if (!data) {
      clear();
      return { data: { session: null } };
    }
    persist(data.accessToken, data.refreshToken);
    return { data: { session: sessionFromTokens(data.accessToken, data.refreshToken) } };
  }

  async function getUser(): Promise<{ data: { user: AuthUser | null } }> {
    const { data } = await getSession();
    return { data: { user: data.session?.user ?? null } };
  }

  async function signInWithPassword({ phone, password }: { phone: string; password: string }) {
    const { data, error } = await apiPost<{ accessToken: string; refreshToken: string }>('/auth/login', {
      phone,
      password,
    });
    if (!data) return { data: { session: null, user: null }, error };
    const session = sessionFromTokens(data.accessToken, data.refreshToken);
    persist(data.accessToken, data.refreshToken);
    return { data: { session, user: session.user }, error: null };
  }

  /**
   * Re-verification OTP for an ALREADY-authenticated caller (delete-account
   * is the only user) — see AuthController#sendIdentityOtp. Unlike
   * Supabase's signInWithOtp, this never signs anyone in by itself; the
   * caller already has a session and keeps it regardless of the OTP result.
   */
  async function signInWithOtp({ phone: _phone }: { phone: string }) {
    const accessToken = cookies.get(ACCESS_COOKIE);
    if (!accessToken) return { data: {}, error: { message: 'Not signed in.' } };
    const { error } = await apiPost<{ ok: true }>('/auth/identity/send-otp', {}, accessToken);
    return { data: {}, error };
  }

  async function verifyOtp(params: { phone?: string; token?: string; otp?: string; type?: string }) {
    const code = params.token ?? params.otp ?? '';
    const accessToken = cookies.get(ACCESS_COOKIE);
    if (accessToken) {
      // Identity re-verification path (delete-account) — tied to the
      // caller's OWN already-authenticated account, not the `phone` param.
      const { error } = await apiPost<{ ok: true }>('/auth/identity/verify-otp', { otp: code }, accessToken);
      return { data: {}, error };
    }
    // Signed-out path: the signup flow's own OTP verification.
    const { data, error } = await apiPost<{ accessToken: string; refreshToken: string; userId: string }>(
      '/auth/signup/verify',
      { phone: params.phone, otp: code },
    );
    if (!data) return { data: { session: null }, error };
    const session = sessionFromTokens(data.accessToken, data.refreshToken);
    persist(data.accessToken, data.refreshToken);
    return { data: { session, user: session.user }, error: null };
  }

  async function signUp({
    phone,
    password,
    options,
  }: {
    phone: string;
    password: string;
    options?: { data?: { full_name?: string; name?: string } };
  }) {
    const name = options?.data?.full_name ?? options?.data?.name ?? '';
    const { error } = await apiPost<{ userId: string }>('/auth/signup', { name, phone, password });
    return { data: {}, error };
  }

  function signOut() {
    clear();
    return Promise.resolve({ error: null });
  }

  function onAuthStateChange(cb: () => void) {
    if (typeof window === 'undefined') {
      return { data: { subscription: { unsubscribe: () => {} } } };
    }
    const handler = () => cb();
    window.addEventListener(AUTH_CHANGE_EVENT, handler);
    return { data: { subscription: { unsubscribe: () => window.removeEventListener(AUTH_CHANGE_EVENT, handler) } } };
  }

  return {
    auth: {
      getSession,
      getUser,
      signInWithPassword,
      signInWithOtp,
      verifyOtp,
      signUp,
      signOut,
      onAuthStateChange,
    },
  };
}

export type AuthClient = ReturnType<typeof createAuthClient>;
