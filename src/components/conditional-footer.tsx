import { headers } from "next/headers";
import { ConditionalFooterClient } from "./conditional-footer-client";
import { getWorkspaceFromHost } from "@/lib/effective-path";

// See conditional-header.tsx for why this is split into a server piece
// (just the Host-header read) and a client piece reacting to usePathname()
// — a server-only per-request check here goes stale after a client-side
// <Link> navigation, since this component lives in the root layout and
// Next's partial rendering doesn't re-invoke a shared ancestor layout for a
// changed child segment.
export async function ConditionalFooter() {
  const host = (await headers()).get("host") ?? "";
  return <ConditionalFooterClient workspace={getWorkspaceFromHost(host)} />;
}
