"use client";

import { newPasswordMinimum, newPasswordSchema } from "@/lib/validation";
import { openAccount } from "@/lib/complete-auth";
import { useSignIn } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { safeSharedWorkPath, WORK_RETURN_STORAGE_KEY } from "@/lib/safe-work-return";

type Step = "email" | "code" | "password" | "additional";

export default function ForgotPasswordPage() {
  const { signIn, fetchStatus } = useSignIn();
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loginHref, setLoginHref] = useState("/login");

  useEffect(() => {
    try {
      const destination = safeSharedWorkPath(sessionStorage.getItem(WORK_RETURN_STORAGE_KEY));
      if (destination) setLoginHref(`/login?${new URLSearchParams({ return_to: destination })}`);
    } catch { /* Signing in still works when session storage is unavailable. */ }
  }, []);

  async function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const { error: createError } = await signIn.create({ identifier: email.trim() });
      if (!createError) await signIn.resetPasswordEmailCode.sendCode();
      // Use the same message whether the address exists or a code was sent.
      setCode(""); setStep("code");
    } catch {
      setError("Could not start password recovery. Check your connection and try again.");
    } finally { setBusy(false); }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !code.trim()) return;
    setBusy(true); setError("");
    try {
      const { error: verifyError } = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
      if (verifyError) { setError("The code could not be verified. Check it or request a new code."); return; }
      if (signIn.status === "needs_new_password") { setCode(""); setStep("password"); }
      else setError("Could not continue recovery. Request a new code and try again.");
    } catch { setError("Could not verify the code. Check your connection and try again."); }
    finally { setBusy(false); }
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const valid = newPasswordSchema.safeParse(password);
    if (!valid.success) { setError(valid.error.issues[0].message); return; }
    if (password !== confirmation) { setError("Passwords do not match."); return; }
    setBusy(true); setError("");
    try {
      const { error: passwordError } = await signIn.resetPasswordEmailCode.submitPassword({ password, signOutOfOtherSessions: true });
      if (passwordError) { setError(passwordError.longMessage || passwordError.message || "Could not update the password. Try another password."); return; }
      setPassword(""); setConfirmation("");
      if (signIn.status === "complete") {
        const { error: finalizeError } = await signIn.finalize({ navigate: async ({ session, decorateUrl }) => {
          if (session.currentTask) { setStep("additional"); return; }
          await openAccount({ role: "MEMBER", purpose: "login" }, decorateUrl, router.replace);
        } });
        if (finalizeError) setStep("additional");
      } else setStep("additional");
    } catch { setError("Could not complete password recovery. Please try signing in or request another code."); }
    finally { setBusy(false); }
  }

  const pending = busy || fetchStatus === "fetching";
  return <div className="flex min-h-[75svh] w-full items-center justify-center border-t border-border py-4 sm:p-4">
    <Card className="w-full max-w-md border-border shadow-sm">
      <CardHeader className="space-y-1"><h1 className="text-2xl font-medium">{step === "email" ? "Reset your password" : step === "code" ? "Check your email" : step === "password" ? "Choose a new password" : "Continue signing in"}</h1><CardDescription>{step === "email" ? "Enter the email address you use for Meldora." : step === "code" ? "If an eligible account exists, a recovery code may arrive by email. Check your inbox and spam folder." : step === "password" ? "Enter a new password for your account." : "Your recovery may require additional verification. Return to sign in to continue."}</CardDescription></CardHeader>
      <CardContent>
        {error && <p role="alert" className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {step === "email" && <form onSubmit={sendCode} className="space-y-4"><div className="space-y-2"><label htmlFor="recovery-email" className="text-sm font-medium">Email address</label><Input id="recovery-email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required maxLength={254} disabled={pending} /></div><Button type="submit" className="w-full" disabled={pending}>{pending ? "Sending…" : "Send recovery code"}</Button></form>}
        {step === "code" && <form onSubmit={verifyCode} className="space-y-4"><div className="space-y-2"><label htmlFor="recovery-code" className="text-sm font-medium">Recovery code</label><Input id="recovery-code" autoComplete="one-time-code" inputMode="numeric" value={code} onChange={event => setCode(event.target.value)} required maxLength={32} disabled={pending} /></div><Button type="submit" className="w-full" disabled={pending}>{pending ? "Verifying…" : "Verify code"}</Button><button type="button" disabled={pending} className="text-sm text-primary underline underline-offset-4" onClick={() => { setCode(""); setError(""); setStep("email"); }}>Try another email or request a new code</button></form>}
        {step === "password" && <form onSubmit={submitPassword} className="space-y-4"><div className="space-y-2"><label htmlFor="new-password" className="text-sm font-medium">New password</label><Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} minLength={newPasswordMinimum} required disabled={pending} /></div><div className="space-y-2"><label htmlFor="confirm-password" className="text-sm font-medium">Confirm new password</label><Input id="confirm-password" type="password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} minLength={newPasswordMinimum} required disabled={pending} /></div><p className="text-xs text-muted-foreground">Use at least {newPasswordMinimum} characters. Resetting your password signs out your other sessions.</p><Button type="submit" className="w-full" disabled={pending}>{pending ? "Updating…" : "Reset password"}</Button></form>}
      </CardContent>
      <CardFooter><Link href={loginHref} className="rounded-sm text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Back to sign in</Link></CardFooter>
    </Card>
  </div>;
}
