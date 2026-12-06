"use client";

import { useRouter } from "next/navigation";
import { ThemeToggle } from "./theme-toggle";
import { useIdentity } from "@/lib/use-identity";
import { useWorkspaceHeaderTitle } from "@/lib/workspace-header-title";

/**
 * Minimal header for the operator/admin dashboards — no passenger nav
 * (search/routes/tickets/language switcher), since those pages already have
 * their own sidebar nav (OperatorNav/AdminNav). Keeping this separate from
 * SiteHeader is what actually makes these feel like distinct workspaces
 * instead of the passenger site with an extra sidebar bolted on.
 *
 * Both workspaces' own logo lives at the top of their sidebar (see
 * sidebar-shell.tsx / admin-chrome.tsx), so this header skips it to avoid
 * showing the wordmark twice, and gets a plain "Sign out" button here
 * instead of a dropdown — matching the clean dashboard reference this was
 * redesigned against.
 *
 * The left side shows whatever page-specific title the current page
 * published via SetWorkspaceHeaderTitle (e.g. the operator Overview page's
 * "Good afternoon, X" greeting) — blank on pages that don't set one, since
 * this header has no title of its own to fall back to.
 */
export function WorkspaceHeader({
  workspace,
}: {
  workspace: "operator" | "admin";
}) {
  const { signOut } = useIdentity();
  const router = useRouter();
  const pageTitle = useWorkspaceHeaderTitle();
  const sidebarOffset = workspace === "operator" ? "lg:pl-72" : "lg:pl-64";

  async function handleSignOut() {
    await signOut();
    // Plain "/login", not localizePath — operator/admin routes aren't locale
    // prefixed, so /en/login would 404.
    router.push("/login");
    router.refresh();
  }

  return (
    <header className={`sticky top-0 z-50 border-b border-border bg-card/80 backdrop-blur-md transition-colors duration-300 ${sidebarOffset}`}>
      <div className="flex items-center justify-between px-4 py-4 sm:px-5 lg:px-5">
        {pageTitle ? (
          <div>
            <p className="font-heading text-lg font-bold leading-tight tracking-tight">{pageTitle.title}</p>
            {pageTitle.subtitle && <p className="ui text-xs text-muted-foreground">{pageTitle.subtitle}</p>}
          </div>
        ) : (
          <span />
        )}
        <div className="ui flex items-center gap-3 text-sm">
          <ThemeToggle />
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-brand hover:text-brand"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
