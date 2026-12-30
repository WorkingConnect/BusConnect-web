import { createAuthClient, type CookieAdapter } from '@/lib/auth/client-factory';
import { COOKIE_DOMAIN } from './cookie-domain';

function getBrowserCookie(name: string): string | undefined {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

function setBrowserCookie(name: string, value: string, maxAgeSeconds: number): void {
  const domainPart = COOKIE_DOMAIN ? `; Domain=${COOKIE_DOMAIN}` : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${domainPart}`;
}

function removeBrowserCookie(name: string): void {
  const domainPart = COOKIE_DOMAIN ? `; Domain=${COOKIE_DOMAIN}` : '';
  document.cookie = `${name}=; Path=/; Max-Age=0${domainPart}`;
}

const browserCookies: CookieAdapter = {
  get: getBrowserCookie,
  set: setBrowserCookie,
  remove: removeBrowserCookie,
};

/**
 * Client-side auth client — same `.auth.*` method names/shapes the old
 * Supabase browser client had (see lib/auth/client-factory.ts), backed by
 * BusConnect-api's own JWT endpoints instead. Session lives in two plain
 * cookies shared across every busconnect.lk subdomain via COOKIE_DOMAIN,
 * same as the Supabase client did.
 */
export function createClient() {
  return createAuthClient(browserCookies);
}
