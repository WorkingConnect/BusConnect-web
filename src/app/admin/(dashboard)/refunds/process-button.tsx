"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Check, CreditCard, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { processAdminRefund, ApiError } from "@/lib/api";

// Label + icon reflect what actually happens server-side (admin.service.ts
// processRefund): a real Dialog gateway refund, a real wallet credit, or (no
// paid payment on record — legacy/unknown) just marking it processed.
const METHOD_META: Record<string, { label: string; icon: typeof Check }> = {
  dialog: { label: "Refund via Dialog", icon: CreditCard },
  wallet: { label: "Credit wallet", icon: Wallet },
};

export function ProcessButton({
  refundId,
  refundMethod,
  defaultAmount,
}: {
  refundId: string;
  refundMethod: string | null;
  /** The policy-computed amount this refund was queued with — prefills the
   *  editable field; admin can lower it (e.g. a goodwill reduction) before
   *  processing. The server caps it at what was actually paid regardless. */
  defaultAmount: number;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState(String(defaultAmount));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta = (refundMethod && METHOD_META[refundMethod]) || { label: "Mark processed", icon: Check };
  const Icon = meta.icon;
  const parsedAmount = Number(amount);
  const amountValid = amount.trim() !== "" && Number.isFinite(parsedAmount) && parsedAmount >= 0;

  async function process() {
    if (!amountValid) return;
    setError(null);
    setBusy(true);
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;
      await processAdminRefund(session.access_token, refundId, parsedAmount);
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not process this refund.");
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex items-center gap-1.5">
        <span className="ui text-xs text-muted-foreground">LKR</span>
        <input
          type="number"
          min={0}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          disabled={busy}
          className="field h-8 w-24 px-2 py-1 text-right text-xs"
        />
        <button
          type="button"
          onClick={process}
          disabled={busy || !amountValid}
          className="ui inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
        >
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Icon size={13} />}
          {meta.label}
        </button>
      </div>
      {error && <p className="ui text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
