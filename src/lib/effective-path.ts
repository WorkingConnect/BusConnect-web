import { stripLocalePrefix } from "@/lib/i18n/config";

export type Workspace = "operator" | "admin" | null;

const SUBDOMAIN_WORKSPACE: Record<string, "operator" | "admin"> = {
  operator: "operator",
  admin: "admin",
};

/** Mirrors proxy.ts's SUBDOMAIN_PREFIX lookup — which workspace (if any)
 *  this request's Host header identifies. Host isn't available to a client
 *  component, so this is resolved once server-side and passed down as a
 *  prop (see conditional-header.tsx). */
export function getWorkspaceFromHost(host: string): Workspace {
  const subdomain = host.split(".")[0];
  return SUBDOMAIN_WORKSPACE[subdomain] ?? null;
}

/**
 * Reconstructs the same "effective path" proxy.ts computes server-side
 * (see proxy.ts's workspace rewrite and resolveLocale()), from the
 * browser-visible pathname (usePathname()) plus which workspace subdomain
 * is active. On operator.busconnect.lk/admin.busconnect.lk the address bar
 * never shows the "/operator"/"/admin" prefix the proxy rewrites to
 * internally, so that prefix is re-added here; on the main domain, routes
 * instead carry a locale prefix (/en/login) that gets stripped instead.
 */
export function toEffectivePath(pathname: string, workspace: Workspace): string {
  if (workspace) {
    return pathname.startsWith(`/${workspace}`) ? pathname : `/${workspace}${pathname === "/" ? "" : pathname}`;
  }
  return stripLocalePrefix(pathname);
}
