"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getMyRoles, type MyRoles } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";

/**
 * "Become an operator" for visitors who aren't linked to one yet (covers
 * signed-out visitors, the actual target audience for this CTA, and
 * signed-in riders who haven't applied) — swaps to a direct "Operator
 * dashboard" link once they are one, so this footer slot always has a
 * relevant next step instead of just disappearing. Conductors don't have a
 * web dashboard at all (they use the separate Pilot mobile app), so this
 * never distinguishes by operatorRole — "Operator dashboard" covers both
 * owner and pilot operator_users rows. Mirrors user-menu-dropdown.tsx's
 * dashboard item, which only renders while already inside the operator
 * workspace — this is the passenger-facing site's only other entry point
 * into it.
 */
export function OperatorFooterLink() {
  const [roles, setRoles] = useState<MyRoles | null>(null);
  const [loaded, setLoaded] = useState(false);
  const tFooter = useT("footer");
  const tNav = useT("nav");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        if (!cancelled) setLoaded(true);
        return;
      }
      try {
        const myRoles = await getMyRoles(session.access_token);
        if (!cancelled) setRoles(myRoles);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!loaded) return null;

  if (roles?.isOperator) {
    return (
      <li>
        <Link href="/operator" className="transition-colors hover:text-foreground">
          {tNav("operatorDashboard")}
        </Link>
      </li>
    );
  }

  return (
    <li>
      {/* Opens in a new tab — this is a context switch away from whatever the
       *  visitor was browsing (a search, route results), so it shouldn't
       *  cost them that page. */}
      <Link
        href="/operator/apply"
        target="_blank"
        rel="noopener noreferrer"
        className="transition-colors hover:text-foreground"
      >
        {tFooter("becomeOperator")}
      </Link>
    </li>
  );
}
