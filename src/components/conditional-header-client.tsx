"use client";

import { usePathname } from "next/navigation";
import { SiteHeader } from "./site-header";
import { WorkspaceHeader } from "./workspace-header";
import { toEffectivePath, type Workspace } from "@/lib/effective-path";

export function ConditionalHeaderClient({ workspace }: { workspace: Workspace }) {
  const path = toEffectivePath(usePathname(), workspace);

  // Login pages are a standalone centered card + logo, no chrome at all —
  // not even the workspace header (there's nothing to navigate to yet).
  // Same for the operator application wizard, which is its own full-height
  // two-panel layout (see app/operator/apply/page.tsx) — a workspace header
  // on top would eat into that full-screen split for someone who isn't an
  // operator yet anyway.
  if (path.startsWith("/login") || path === "/admin/login" || path === "/operator/login" || path === "/operator/apply") {
    return null;
  }

  if (path === "/admin" || path.startsWith("/admin/")) {
    return <WorkspaceHeader workspace="admin" />;
  }
  if (path === "/operator" || path.startsWith("/operator/")) {
    return <WorkspaceHeader workspace="operator" />;
  }
  return <SiteHeader />;
}
