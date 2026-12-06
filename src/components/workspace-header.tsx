"use client";

import { useRouter } from "next/navigation";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";
import { useIdentity } from "@/lib/use-identity";
import { useWorkspaceHeaderTitle } from "@/lib/workspace-header-title";

/**
 * Minimal header for the operator/admin dashboards — no passenger nav
 * (search/routes/tickets/language switcher), since those pages already have
 * their own sidebar nav (OperatorNav/AdminNav). Keeping this separate from
 * SiteHeader is what actually makes these feel like distinct workspaces
 * instead of the passenger site with an extra sidebar bolted on.
 *
 * The operator workspace's own logo now lives at the top of its sidebar
 * (see sidebar-shell.tsx), so this header skips it there to avoid showing
 * the wordmark twice — and gets its own plain "Sign out" button here instead
 * of a dropdown, matching the clean dashboard reference this was redesigned
 * against. Admin keeps the logo + UserMenu dropdown unchanged (out of scope
 * for this pass).
 *
 * The left side shows whatever page-specific title the current operator page
 * published via SetWorkspaceHeaderTitle (e.g. the Overview page's "Good
 * afternoon, X" greeting) — blank on pages that don't set one, since this
 * header has no title of its own to fall back to.
 */
export function WorkspaceHeader({
  homeHref,
  workspace,
}: {
  homeHref: string;
  workspace: "operator" | "admin";
}) {
  const { identity, signOut } = useIdentity();
  const router = useRouter();
  const pageTitle = useWorkspaceHeaderTitle();

  async function handleSignOut() {
    await signOut();
    // Plain "/login", not localizePath — operator/admin routes aren't locale
    // prefixed, so /en/login would 404.
    router.push("/login");
    router.refresh();
  }

  return (
    <header
      className={`sticky top-0 z-50 border-b border-border bg-card/80 backdrop-blur-md transition-colors duration-300 ${
        workspace === "operator" ? "lg:pl-64" : ""
      }`}
    >
      <div className="flex items-center justify-between px-4 py-4 sm:px-5 lg:px-5">
        {workspace === "admin" ? (
          <Logo href={homeHref} height={34} />
        ) : pageTitle ? (
          <div>
            <p className="font-heading text-lg font-bold leading-tight tracking-tight">{pageTitle.title}</p>
            {pageTitle.subtitle && <p className="ui text-xs text-muted-foreground">{pageTitle.subtitle}</p>}
          </div>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-4">
          {workspace === "admin" && identity && (
            <div className="ui hidden text-right sm:block">
              <p className="text-sm font-semibold text-foreground">{identity.fullName || identity.email}</p>
              <p className="text-xs text-muted-foreground">
                {identity.fullName ? `${identity.email} · Admin` : "Admin"}
              </p>
            </div>
          )}
          <div className="ui flex items-center gap-3 text-sm">
            <ThemeToggle />
            {workspace === "admin" && <UserMenu workspace={workspace} />}
            {workspace === "operator" && (
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-brand hover:text-brand"
              >
                Sign out
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
