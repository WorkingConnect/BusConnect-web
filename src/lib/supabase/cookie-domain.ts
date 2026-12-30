/**
 * Shares the session cookie across every busconnect.lk subdomain (www,
 * operator, admin) so signing in once works everywhere — an operator signed
 * in on the main site is already signed in on operator.busconnect.lk.
 *
 * Only applied in real production: setting `Domain=.busconnect.lk` on
 * localhost or a preview deploy makes the browser reject the cookie
 * outright (its actual host doesn't match that domain), which would break
 * auth entirely in dev/preview rather than just not sharing it. Self-hosted
 * on the VPS (pm2 + nginx, not Vercel) — NODE_ENV is what actually
 * distinguishes a real deploy from `next dev` here.
 */
export const COOKIE_DOMAIN =
  process.env.NODE_ENV === 'production' ? '.busconnect.lk' : undefined;
