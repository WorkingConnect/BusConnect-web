"use client";

import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { Loader2 } from "lucide-react";
import { requestPasswordReset, resetPassword, ApiError } from "@/lib/api";
import { Logo } from "@/components/logo";
import { PhoneField } from "@/components/phone-field";
import { toE164 } from "@/lib/phone";

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotPasswordForm />
    </Suspense>
  );
}

/**
 * The OTP and the new password are verified together in one call
 * (AuthService#resetPassword) rather than Supabase's old two-step
 * verify-then-updateUser (which relied on a phone OTP verification
 * itself completing a full sign-in) — so a wrong code only surfaces once
 * the final "Save new password" submit, not at the OTP stage itself. No
 * session is created by this flow; the user signs in with their new
 * password afterward, same as a first-time login.
 */
function ForgotPasswordForm() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [stage, setStage] = useState<"phone" | "otp" | "password">("phone");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await requestPasswordReset(toE164(phone));
      setStage("otp");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not send the code. Try again.");
    } finally {
      setLoading(false);
    }
  }

  function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (otp.trim().length < 6) {
      setError("Enter the 6-digit code.");
      return;
    }
    setStage("password");
  }

  async function setNewPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    try {
      await resetPassword(toE164(phone), otp.trim(), password);
      router.push("/login");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not reset your password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <div className="card p-8">
        <div className="mb-8 flex justify-center">
          <Logo height={44} />
        </div>
        <h1 className="font-heading text-center text-2xl font-bold tracking-tight">Reset your password</h1>
        <p className="ui mt-2 text-center text-sm text-slate-600 dark:text-zinc-400">
          {stage === "phone" && "Enter your phone number and we'll send you a code."}
          {stage === "otp" && `Enter the code sent to ${toE164(phone)}.`}
          {stage === "password" && "Choose a new password for your account."}
        </p>

        <div className="mt-7">
          {stage === "phone" && (
            <form onSubmit={sendCode} className="flex flex-col gap-4">
              <Label text="Phone number">
                <PhoneField value={phone} onChange={setPhone} required />
              </Label>
              {error && <ErrorText>{error}</ErrorText>}
              <SubmitButton loading={loading} idle="Send code" busy="Sending…" />
            </form>
          )}

          {stage === "otp" && (
            <form onSubmit={verifyCode} className="flex flex-col gap-4">
              <Label text="One-time code">
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  required
                  className="field tracking-[0.4em]"
                />
              </Label>
              {error && <ErrorText>{error}</ErrorText>}
              <SubmitButton loading={loading} idle="Verify code" busy="Verifying…" />
            </form>
          )}

          {stage === "password" && (
            <form onSubmit={setNewPassword} className="flex flex-col gap-4">
              <Label text="New password">
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="field"
                />
              </Label>
              {error && <ErrorText>{error}</ErrorText>}
              <SubmitButton loading={loading} idle="Save new password" busy="Saving…" />
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="ui flex flex-col gap-1.5 text-sm font-medium text-slate-700 dark:text-zinc-300">
      {text}
      {children}
    </label>
  );
}
function ErrorText({ children }: { children: React.ReactNode }) {
  return <p className="ui text-sm text-red-600 dark:text-red-400">{children}</p>;
}
function SubmitButton({ loading, idle, busy }: { loading: boolean; idle: string; busy: string }) {
  return (
    <button type="submit" disabled={loading} className="btn-primary mt-1">
      {loading && <Loader2 size={18} className="animate-spin" />}
      {loading ? busy : idle}
    </button>
  );
}
