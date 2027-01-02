import { headers } from "next/headers";
import { SiteFooter } from "./site-footer";
import { stripLocalePrefix } from "@/lib/i18n/config";

// Authenticated app sections (operator/admin workspaces) are their own
// dashboard shell, not a marketing page — no footer, same as most SaaS
// dashboards. /login is a standalone centered card — see
// conditional-header.tsx, which hides the header on this same route.
const HIDE_FOOTER_PREFIXES = ["/operator", "/admin", "/login"];

// See conditional-header.tsx for why this reads x-effective-path instead of
// usePathname() — a subdomain rewrite is invisible to the browser's URL bar.
// Passenger routes carry a locale prefix (/en/login), so it's stripped
// before matching, same as conditional-header.tsx.
export async function ConditionalFooter() {
  const path = stripLocalePrefix((await headers()).get("x-effective-path") ?? "/");
  if (HIDE_FOOTER_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
    return null;
  }
  return <SiteFooter />;
}
