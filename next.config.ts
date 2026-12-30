import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The floating dev-mode status button sits bottom-left and overlaps the
  // operator mobile bottom tab bar during development. It never ships to
  // production; turning it off keeps the dev view clean.
  devIndicators: false,
  // Drops the "X-Powered-By: Next.js" response header — free framework
  // fingerprinting for an attacker, no upside for anyone else.
  poweredByHeader: false,
  images: {
    // Plain object, not `new URL(...)` — Next.js pulls `search` off the URL
    // literally, and a bare "**" URL has no "?", so `new URL(...)` yields
    // `search: ""` and Next then requires an exact-empty query string on
    // every match. That silently rejects any signed Storage URL (they always
    // carry `?token=...`), even though this same pattern matches plain
    // public-bucket URLs fine. Omitting `search` here (pattern.search stays
    // undefined) skips that check entirely, so any query string is allowed.
    remotePatterns: [
      // Cloudflare R2 (operator logos, bus/route photos, etc.) — replaces
      // Supabase Storage, which this app no longer talks to.
      { protocol: "https", hostname: "cdn.busconnect.lk" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Vercel already sends a baseline HSTS header; this is the same
          // directive made explicit in code (not dependent on platform
          // defaults) plus includeSubDomains/preload, which Vercel's own
          // default doesn't add.
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // No legitimate reason for any page here (passenger, operator, or
          // admin) to render inside another site's iframe.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // camera=(self), not camera=() — /operator/scan uses getUserMedia
          // for QR ticket scanning (src/components/ticket-scanner.tsx); this
          // still blocks camera access from any cross-origin/iframe context.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
