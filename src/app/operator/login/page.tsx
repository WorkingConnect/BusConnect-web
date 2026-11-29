"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/logo";
import { PhoneField } from "@/components/phone-field";
import { toE164 } from "@/lib/phone";

export default function OperatorLoginPage() {
  return (
    <Suspense>
      <OperatorLoginForm />
    </Suspense>
  );
}

/**
 * Same account as the passenger app — an operator's login is the phone +
 * password they already use, just linked to an operator_users row after
 * admin approval (see /operator/apply). This page exists so operator staff
 * land on operator.busconnect.lk without ever seeing passenger-app chrome,
 * not because the underlying auth is any different.
 */
function OperatorLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/";

  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ phone: toE164(phone), password });
    if (error) {
      setLoading(false);
      return setError(error.message);
    }

    // Phone + password is the same login as the passenger app — correct
    // credentials alone don't mean this account is actually an operator.
    // Reject here, before anything in /operator/* ever runs with a session
    // for an account that isn't linked to one (see operator_users' "own
    // operator membership" RLS policy, which is what makes this select work
    // for the signed-in user's own row).
    const { data: membership, error: membershipError } = await supabase
      .from("operator_users")
      .select("operator_id")
      .eq("user_id", data.user.id)
      .maybeSingle();
    setLoading(false);
    if (membershipError || !membership) {
      await supabase.auth.signOut();
      setError("This account isn't linked to any bus operator. Apply below if you run a bus fleet.");
      return;
    }

    router.push(next);
    router.refresh();
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <div className="card p-8">
        <div className="mb-6 flex flex-col items-center gap-3">
          <Logo height={40} href="/login" />
          <span className="ui rounded-md bg-brand-soft px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-brand dark:bg-brand-soft-dark dark:text-blue-300">
            Operator Portal
          </span>
        </div>
        <p className="ui text-center text-sm text-slate-600 dark:text-zinc-400">
          Sign in with your BusConnect phone number and password.
        </p>

        <form onSubmit={signIn} className="mt-7 flex flex-col gap-4">
          <label className="ui flex flex-col gap-1.5 text-sm font-medium text-slate-700 dark:text-zinc-300">
            Phone number
            <PhoneField value={phone} onChange={setPhone} required />
          </label>
          <label className="ui flex flex-col gap-1.5 text-sm font-medium text-slate-700 dark:text-zinc-300">
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="field"
            />
          </label>
          <a
            href="https://www.busconnect.lk/forgot-password"
            className="ui -mt-2 self-end text-sm font-medium text-brand underline dark:text-blue-400"
          >
            Forgot password?
          </a>
          {error && <p className="ui text-sm text-red-600 dark:text-red-400">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary mt-1">
            {loading && <Loader2 size={18} className="animate-spin" />}
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="ui mt-6 text-center text-sm text-slate-600 dark:text-zinc-400">
          Not registered as an operator yet?{" "}
          <a
            href="https://www.busconnect.lk/operator/apply"
            className="font-semibold text-brand underline dark:text-blue-400"
          >
            Apply here
          </a>
        </p>
      </div>
    </div>
  );
}
