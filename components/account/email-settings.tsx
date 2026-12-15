"use client";

import { useReverification, useUser } from "@clerk/nextjs";
import type { EmailAddressResource } from "@clerk/nextjs/types";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function EmailSettings() {
  const { user } = useUser();
  const [pending, setPending] = useState<EmailAddressResource | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const addEmail = useReverification(async (email: string) => {
    if (!user) throw new Error("Sign in again to continue.");
    return user.createEmailAddress({ email });
  });
  const removeEmail = useReverification(async (email: EmailAddressResource) => email.destroy());

  async function add(form: FormData) {
    setBusy(true); setMessage("");
    try {
      const email = await addEmail(String(form.get("email") || "").trim());
      setPending(email);
      await user?.reload();
      await email.prepareVerification({ strategy: "email_code" });
      setMessage("A verification code has been sent.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not add email."); }
    finally { setBusy(false); }
  }
  async function verify(form: FormData) {
    if (!pending) return;
    setBusy(true); setMessage("");
    try {
      const result = await pending.attemptVerification({ code: String(form.get("code") || "").trim() });
      if (result.verification.status !== "verified") throw new Error("Email verification is not complete.");
      await user?.reload(); setPending(null); setMessage("Email verified.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not verify email."); }
    finally { setBusy(false); }
  }
  async function remove(email: EmailAddressResource) {
    setBusy(true); setMessage("");
    try { await removeEmail(email); await user?.reload(); if (pending?.id === email.id) setPending(null); setMessage("Email removed."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not remove email."); }
    finally { setBusy(false); }
  }
  async function sendCode(email: EmailAddressResource) {
    setBusy(true); setMessage("");
    try { setPending(email); await email.prepareVerification({ strategy: "email_code" }); setMessage("A verification code has been sent."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not send a verification code."); }
    finally { setBusy(false); }
  }
  if (!user) return null;
  return <section className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6">
    <h2 className="text-lg font-semibold">Email addresses</h2>
    <ul className="space-y-2">{user.emailAddresses.map((email) => <li key={email.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="break-all">{email.emailAddress} {email.id === user.primaryEmailAddressId ? "(primary)" : email.verification.status === "verified" ? "(verified)" : "(not verified)"}</span>
      <span className="flex gap-2">
        {email.verification.status !== "verified" && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void sendCode(email)}>Verify</Button>}
        {email.id !== user.primaryEmailAddressId && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void remove(email)}>Remove</Button>}
      </span>
    </li>)}</ul>
    <form action={add} className="space-y-2"><label htmlFor="additional-email" className="text-sm font-medium">Add email address</label><Input id="additional-email" name="email" type="email" autoComplete="email" required disabled={busy} /><Button type="submit" variant="outline" disabled={busy}>Add email</Button></form>
    {pending && <form action={verify} className="space-y-2"><label htmlFor="email-code" className="text-sm font-medium">Code for {pending.emailAddress}</label><Input id="email-code" name="code" inputMode="numeric" autoComplete="one-time-code" required disabled={busy} /><Button type="submit" disabled={busy}>Verify email</Button></form>}
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
}
