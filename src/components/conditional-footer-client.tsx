"use client";

import { usePathname } from "next/navigation";
import { SiteFooter } from "./site-footer";
import { toEffectivePath, type Workspace } from "@/lib/effective-path";

// Authenticated app sections (operator/admin workspaces) are their own
// dashboard shell, not a marketing page — no footer, same as most SaaS
// dashboards. /login is a standalone centered card — see
// conditional-header.tsx, which hides the header on this same route.
const HIDE_FOOTER_PREFIXES = ["/operator", "/admin", "/login"];

export function ConditionalFooterClient({ workspace }: { workspace: Workspace }) {
  const path = toEffectivePath(usePathname(), workspace);
  if (HIDE_FOOTER_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
    return null;
  }
  return <SiteFooter />;
}
