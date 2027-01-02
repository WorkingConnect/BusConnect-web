import { headers } from "next/headers";
import { ConditionalHeaderClient } from "./conditional-header-client";
import { getWorkspaceFromHost } from "@/lib/effective-path";

/**
 * Only the Host-header read genuinely needs the server — everything
 * path-dependent happens client-side in ConditionalHeaderClient via
 * usePathname(), so the header correctly recomputes on every client-side
 * <Link> navigation too. A server-only per-request check here would go
 * stale after a soft navigation: this component lives in the root layout,
 * and Next's partial rendering doesn't re-invoke a shared ancestor layout
 * just because a child route changed — it only swaps the changed segment,
 * which previously left the header (and footer) showing whatever the FIRST
 * page load on this layout happened to render, even after navigating to
 * /login client-side.
 */
export async function ConditionalHeader() {
  const host = (await headers()).get("host") ?? "";
  return <ConditionalHeaderClient workspace={getWorkspaceFromHost(host)} />;
}
