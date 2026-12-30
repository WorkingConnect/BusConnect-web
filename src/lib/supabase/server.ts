import { cookies } from 'next/headers';
import { createAuthClient, type CookieAdapter } from '@/lib/auth/client-factory';
import { COOKIE_DOMAIN } from './cookie-domain';

/**
 * Server-side (Server Component / Route Handler / Server Action) auth
 * client — same shape as lib/supabase/client.ts's browser version, backed
 * by the same cookie jar Next.js's `cookies()` API exposes. Writes
 * (persist/clear, inside getSession()'s transparent-refresh path) are
 * wrapped in try/catch because Server Components can't set cookies — same
 * constraint the old Supabase server client had, with the same mitigation
 * (the middleware refreshes the session on every request instead).
 */
export async function createClient() {
  const cookieStore = await cookies();

  const adapter: CookieAdapter = {
    get(name) {
      return cookieStore.get(name)?.value;
    },
    set(name, value, maxAgeSeconds) {
      try {
        cookieStore.set(name, value, { maxAge: maxAgeSeconds, path: '/', domain: COOKIE_DOMAIN, sameSite: 'lax' });
      } catch {
        // Called from a Server Component — safe to ignore.
      }
    },
    remove(name) {
      try {
        cookieStore.set(name, '', { maxAge: 0, path: '/', domain: COOKIE_DOMAIN });
      } catch {
        // Called from a Server Component — safe to ignore.
      }
    },
  };

  return createAuthClient(adapter);
}
