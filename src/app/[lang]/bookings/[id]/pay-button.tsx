"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Loader2, CreditCard, FlaskConical } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { checkoutBooking, devConfirmPayment, ApiError } from "@/lib/api";
import { useSecondsUntil } from "./hold-timer";
import { TurnstileWidget } from "@/components/turnstile-widget";

const TURNSTILE_ENABLED = !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/** Only ever true when the page is actually loaded from localhost — this
 *  button hits a backend route that self-refuses in production regardless,
 *  but hiding it outside local dev keeps it from ever being visible on a
 *  deployed preview/staging build too. */
function isLocalDev(): boolean {
  return typeof window !== "undefined" && window.location.hostname === "localhost";
}

export function PayButton({ bookingId, holdExpiresAt }: { bookingId: string; holdExpiresAt?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  // The API also refuses an expired hold (dialog.service.ts checkout(),
  // 0102's confirm_booking_paid guard) — this just avoids sending a payer
  // into Dialog's hosted checkout only to have it rejected on return.
  const secondsLeft = useSecondsUntil(holdExpiresAt);
  const holdExpired = secondsLeft === 0;

  async function devPay() {
    setError(null);
    setBusy(true);
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        setError("Your session expired. Please sign in again.");
        setBusy(false);
        return;
      }
      await devConfirmPayment(session.access_token, bookingId);
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Dev confirm failed.");
      setBusy(false);
    }
  }

  async function pay() {
    setError(null);
    setBusy(true);
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        setError("Your session expired. Please sign in again.");
        setBusy(false);
        return;
      }

      const { url } = await checkoutBooking(session.access_token, bookingId, turnstileToken ?? undefined);
      // Full-page redirect to Dialog's own hosted checkout page — unlike
      // MPGS's checkout.min.js SDK overlay, Dialog's Connect API hands back
      // a ready-to-use URL, so there's no client-side script to load or
      // configure. Dialog redirects back to our server return URL regardless
      // of outcome (success/cancel/decline); there's no client-side callback.
      window.location.href = url;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not start payment. Try again.");
      setBusy(false);
    }
  }

  const payDisabled = busy || holdExpired || (TURNSTILE_ENABLED && !turnstileToken);

  return (
    <div>
      {TURNSTILE_ENABLED && (
        <div className="mb-3">
          <TurnstileWidget onToken={setTurnstileToken} />
        </div>
      )}
      <button type="button" onClick={pay} disabled={payDisabled} className="btn-primary w-full">
        {busy ? (
          <>
            <Loader2 size={18} className="animate-spin" /> Redirecting to secure checkout…
          </>
        ) : (
          <>
            <CreditCard size={18} /> {holdExpired ? "Seat hold expired" : "Pay securely with card"}
          </>
        )}
      </button>
      <Image
        src="/payment.jpeg"
        alt="Visa, Mastercard, UnionPay, and American Express accepted"
        width={300}
        height={75}
        className="mx-auto mt-3 h-6 w-auto opacity-80"
      />
      {isLocalDev() && (
        <button
          type="button"
          onClick={devPay}
          disabled={busy || holdExpired}
          className="ui mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-amber-400 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 transition-colors hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
        >
          <FlaskConical size={15} /> Dev: mark as paid (skip Dialog)
        </button>
      )}
      {holdExpired && (
        <p className="ui mt-2 text-sm text-red-600 dark:text-red-400">
          Your seat hold has expired. Go back and select seats again before paying.
        </p>
      )}
      {error && <p className="ui mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
