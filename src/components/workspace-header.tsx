"use client";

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
 * The operator workspace skips UserMenu entirely — OperatorNav's own
 * sign-out at the bottom of the sidebar covers that, and duplicating it in
 * a dropdown here was redundant. Admin still gets it (no sidebar
 * equivalent yet).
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
  const { identity } = useIdentity();
  const roleLabel = workspace === "admin" ? "Admin" : "Operator";

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card/80 backdrop-blur-md transition-colors duration-300">
      <div className="flex items-center justify-between px-4 py-4 sm:px-5 lg:px-5">
        <Logo href={homeHref} height={34} />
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
          </div>
        </div>
      </div>
    </header>
  );
}
