"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { updateAdminSettings, ApiError } from "@/lib/api";

/** When on, BookingsService.cancel() never auto-refunds (wallet credit or
 *  Dialog refund) — every self-serve cancellation is queued as
 *  pending_manual instead, same path an automatic attempt already falls
 *  back to on failure. Off (default) keeps today's instant-refund behavior. */
export function ManualApprovalToggle({ initialValue }: { initialValue: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    const next = !value;
    setError(null);
    setBusy(true);
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;
      const updated = await updateAdminSettings(session.access_token, next);
      setValue(updated.manual_refund_approval);
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not update this setting.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 flex items-start gap-3 rounded-2xl border border-border bg-card p-4 sm:max-w-xl">
      <button
        type="button"
        role="switch"
        aria-checked={value}
        onClick={toggle}
        disabled={busy}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
          value ? "bg-emerald-600" : "bg-slate-300 dark:bg-zinc-700"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            value ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
      <div>
        <p className="ui flex items-center gap-2 text-sm font-semibold text-foreground">
          Require manual approval for every refund
          {busy && <Loader2 size={13} className="animate-spin text-muted-foreground" />}
        </p>
        <p className="ui mt-0.5 text-xs text-muted-foreground">
          {value
            ? "On — no refund is ever automatic. Every cancellation lands below for you to review and process, and you can adjust the amount before it goes out."
            : "Off — wallet and card refunds are credited back instantly per the cancellation policy, same as today."}
        </p>
        {error && <p className="ui mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </div>
  );
}
