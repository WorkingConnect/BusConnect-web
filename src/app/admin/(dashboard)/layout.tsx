import { redirect } from "next/navigation";
import { Manrope } from "next/font/google";
import { createClient } from "@/lib/supabase/server";
import {
  getMyRoles,
  getAdminAnalytics,
  listAdminBuses,
  listAdminPilots,
  listAdminJourneys,
  listCancellationRequests,
  listAdminPayouts,
  ApiError,
} from "@/lib/api";
import { AdminChrome } from "./admin-chrome";

// Matches the operator workspace's typeface (Manrope, the clean dashboard
// reference this redesign is modeled on) — scoped to this layout only via
// the CSS var override below, not the site-wide --font-sans/--font-heading
// used by the passenger site.
const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

// Mirrors operator/(dashboard)/layout.tsx: this is the ONLY thing that
// actually gates the sidebar chrome — proxy.ts's route guard just checks
// "is there a session", not "is this session an admin". A signed-out visitor
// still falls through to render children, so each admin page's own "sign in"
// messaging keeps working; but once we've confirmed a session belongs to a
// non-admin, we redirect away instead of rendering admin page content at all
// — every admin page's own API calls would 403 anyway, but a single gate
// here means no page has to get that fail-closed behavior right on its own.
export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  let isAdmin = false;
  if (session) {
    try {
      const roles = await getMyRoles(session.access_token);
      isAdmin = roles.isAdmin;
    } catch (e) {
      void e;
    }
    if (!isAdmin) redirect("/");
  }

  if (!session) {
    return (
      <div
        className={`${manrope.variable} w-full flex-1 px-4 py-10 sm:px-6 lg:px-8`}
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

  // Nav badges — how many operators/buses/pilots are awaiting review, and
  // how many refunds need manual processing. Best-effort: a failed fetch
  // just means no badge, not a broken sidebar.
  let operatorsPending = 0;
  let fleetPending = 0;
  let pilotsPending = 0;
  let refundsPending = 0;
  let reviewPending = 0;
  let payoutsPending = 0;
  try {
    const [analytics, buses, pilots, journeys, cancellationRequests, payouts] = await Promise.all([
      getAdminAnalytics(session!.access_token),
      listAdminBuses(session!.access_token),
      listAdminPilots(session!.access_token),
      listAdminJourneys(session!.access_token),
      listCancellationRequests(session!.access_token),
      listAdminPayouts(session!.access_token),
    ]);
    operatorsPending = analytics.pendingOperators;
    refundsPending = analytics.pendingRefundsCount;
    fleetPending = buses.filter((b) => b.status === "pending").length;
    pilotsPending = pilots.filter((p) => p.status === "pending").length;
    reviewPending = journeys.filter((j) => j.review_status === "pending").length + cancellationRequests.length;
    payoutsPending = payouts.filter((p) => p.settleable).length;
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
  }

  return (
    <div
      className={`${manrope.variable} flex w-full flex-1 flex-col lg:flex-row`}
      style={
        {
          "--font-sans": "var(--font-manrope)",
          "--font-heading": "var(--font-manrope)",
          "--font-inter": "var(--font-manrope)",
        } as React.CSSProperties
      }
    >
      <AdminChrome
        counts={{
          operators: operatorsPending,
          fleet: fleetPending,
          pilots: pilotsPending,
          refunds: refundsPending,
          review: reviewPending,
          payouts: payoutsPending,
        }}
      />
      {/* lg:pl-64 matches the sidebar's fixed w-56 (14rem) width plus a 2rem
          gap — the sidebar is now fixed/out-of-flow (full viewport height,
          see admin-chrome.tsx), so content needs explicit padding instead of
          relying on flex layout to make room for it. */}
      <div className="min-w-0 flex-1 px-4 py-8 pb-24 sm:px-6 lg:px-8 lg:pb-8 lg:pl-64">{children}</div>
    </div>
  );
}
