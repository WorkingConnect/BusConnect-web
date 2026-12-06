import { cookies } from "next/headers";
import { Manrope } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import { getMyRoles, getOperatorFleet, listPilots, ApiError } from "@/lib/api";
import { OperatorChrome } from "./sidebar-shell";
import { AdminModeBanner } from "./admin-mode-banner";

// Operator workspace gets its own typeface (Manrope, matching the clean
// dashboard reference this redesign is modeled on) — scoped to this layout
// only, via the CSS var override below, rather than changing the site-wide
// --font-sans/--font-heading used by the passenger site and admin workspace.
const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

export default async function OperatorDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const cookieStore = await cookies();
  const adminOperatorId = cookieStore.get("admin_operator_id")?.value ?? null;

  let role: "owner" | "pilot" | null = null;
  let operatorStatus: string | null = null;
  let operatorName: string | null = null;
  if (session) {
    try {
      const roles = await getMyRoles(session.access_token);
      role = roles.operatorRole;
      operatorStatus = roles.operatorStatus;
      operatorName = roles.operatorName;
    } catch (e) {
      // Not linked to an operator, or the API is unreachable — the page
      // itself renders the right messaging; just skip the sidebar chrome.
      void e;
    }
  }

  // Not linked to an operator, or the application isn't approved yet —
  // the page itself renders the right messaging (e.g. "application under
  // review"); the workspace nav only makes sense once there's an active
  // operator to actually work in.
  if (!role || operatorStatus !== "active") {
    return (
      <div
        className={`${manrope.variable} w-full flex-1 px-4 py-12 sm:px-6 lg:px-8`}
        style={
          {
            "--font-sans": "var(--font-manrope)",
            "--font-heading": "var(--font-manrope)",
            "--font-inter": "var(--font-manrope)",
          } as React.CSSProperties
        }
      >
        {children}
      </div>
    );
  }

  // Nav badges — how many of the operator's own buses/pilots are still
  // awaiting admin approval. Best-effort: a failed fetch just means no
  // badge, not a broken sidebar.
  let fleetPending = 0;
  let pilotsPending = 0;
  try {
    const [fleet, pilots] = await Promise.all([
      getOperatorFleet(session!.access_token),
      listPilots(session!.access_token),
    ]);
    fleetPending = fleet.buses.filter((b) => b.status === "pending").length;
    pilotsPending = pilots.filter((p) => p.status === "pending").length;
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
  }

  return (
    <div
      className={`${manrope.variable} flex w-full flex-1 flex-col`}
      style={
        {
          "--font-sans": "var(--font-manrope)",
          "--font-heading": "var(--font-manrope)",
          "--font-inter": "var(--font-manrope)",
        } as React.CSSProperties
      }
    >
      {adminOperatorId && <AdminModeBanner operatorName={operatorName} />}
      <div className="flex flex-1 flex-col lg:flex-row">
        <OperatorChrome role={role} counts={{ fleet: fleetPending, pilots: pilotsPending }} />
        {/* lg:pl-72 matches the sidebar's fixed w-64 (16rem) width plus a
            2rem gap — the sidebar is now fixed/out-of-flow (full viewport
            height, see sidebar-shell.tsx), so content needs explicit padding
            instead of relying on flex layout to make room for it. */}
        <div className="min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-8 lg:pl-72">{children}</div>
      </div>
    </div>
  );
}
