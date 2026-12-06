"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";
import { useIdentity } from "@/lib/use-identity";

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
 * The name/role block mirrors the sidebar's identity — same brand-colored
 * system, so the workspace reads as one coherent shell rather than a plain
 * site header bolted above a colored sidebar.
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
  const roleLabel = workspace === "admin" ? "Admin" : "Operator";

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
        {workspace === "admin" ? <Logo href={homeHref} height={34} /> : <span />}
        <div className="flex items-center gap-4">
          {identity && (
            <div className="ui hidden text-right sm:block">
              <p className="text-sm font-semibold text-foreground">{identity.fullName || identity.email}</p>
              <p className="text-xs text-muted-foreground">
                {identity.fullName ? `${identity.email} · ${roleLabel}` : roleLabel}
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
                className="flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-brand hover:text-brand"
              >
                <LogOut size={14} />
                Sign out
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
