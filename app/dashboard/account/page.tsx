"use client";

import { useReverification, useUser } from "@clerk/nextjs";
import { newPasswordMinimum } from "@/lib/validation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { EmailSettings } from "@/components/account/email-settings";
import { SessionSettings } from "@/components/account/session-settings";
import { ConnectedAccounts } from "@/components/account/connected-accounts";

export default function AccountPage() {
  const { user, isLoaded } = useUser();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const updatePassword = useReverification(async (currentPassword: string, newPassword: string) => {
    if (!user) throw new Error("Sign in again to update your password.");
    return user.updatePassword({ currentPassword: currentPassword || undefined, newPassword, signOutOfOtherSessions: true });
  });

  async function updateName(form: FormData) {
    if (!user) return;
    setSaving(true);
    setMessage("");
    try {
      await user.update({ firstName: String(form.get("firstName") || ""), lastName: String(form.get("lastName") || "") });
      const response = await fetch("/api/v1/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "MEMBER" }) });
      if (!response.ok) throw new Error("Your profile was updated, but the app could not sync it. Sign in again to retry.");
      setMessage("Profile updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function updatePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!user || !file) return;
    setSaving(true);
    setMessage("");
    try {
      await user.setProfileImage({ file });
      const response = await fetch("/api/v1/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "MEMBER" }) });
      if (!response.ok) throw new Error("Your photo was updated, but the app could not sync it. Sign in again to retry.");
      setMessage("Photo updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update your photo.");
    } finally { setSaving(false); event.target.value = ""; }
  }

  async function changePassword(form: FormData) {
    setSaving(true);
    setMessage("");
    try {
      await updatePassword(String(form.get("currentPassword") || ""), String(form.get("newPassword") || ""));
      setMessage("Password updated. Other sessions were signed out.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update your password.");
    } finally { setSaving(false); }
  }

  if (!isLoaded) return <p role="status">Loading account...</p>;
  if (!user) return <p>Your account is unavailable. <Link href="/login" className="text-primary underline underline-offset-4">Sign in again</Link> to continue.</p>;
  return (
    <div className="flex w-full max-w-7xl min-w-0 flex-col gap-5">
      <header className="border-b border-border pb-4">
        <p className="text-xs font-medium text-muted-foreground">Account</p>
        <h1 className="mt-0.5 text-balance text-2xl font-semibold tracking-tight text-foreground">Manage account</h1>
        <p className="mt-1 text-pretty text-sm text-muted-foreground">Your profile and sign-in details.</p>
      </header>
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <form action={updateName} className="space-y-4 rounded-xl border border-border bg-card p-5">
            <h2 className="text-base font-semibold">Profile</h2>
            <div className="space-y-2"><label htmlFor="photo" className="text-sm font-medium">Profile photo</label><Input id="photo" type="file" accept="image/*" disabled={saving} onChange={updatePhoto} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><label htmlFor="firstName" className="text-sm font-medium">First name</label><Input id="firstName" name="firstName" defaultValue={user.firstName ?? ""} /></div>
              <div className="space-y-2"><label htmlFor="lastName" className="text-sm font-medium">Last name</label><Input id="lastName" name="lastName" defaultValue={user.lastName ?? ""} /></div>
            </div>
            <div className="space-y-1"><span className="text-sm font-medium">Email</span><p className="text-sm text-muted-foreground">{user.primaryEmailAddress?.emailAddress}</p></div>
            {message && <p role="status" className="text-sm">{message}</p>}
            <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving..." : "Save changes"}</Button>
          </form>
          <form action={changePassword} className="space-y-4 rounded-xl border border-border bg-card p-5">
            <h2 className="text-base font-semibold">Password</h2>
            {user.passwordEnabled && <div className="space-y-2"><label htmlFor="currentPassword" className="text-sm font-medium">Current password</label><Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required /></div>}
            <div className="space-y-2"><label htmlFor="newPassword" className="text-sm font-medium">New password</label><Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={newPasswordMinimum} required /></div>
            <Button type="submit" size="sm" disabled={saving}>{user.passwordEnabled ? "Update password" : "Set password"}</Button>
          </form>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <EmailSettings />
          <SessionSettings />
          <ConnectedAccounts />
        </div>
      </div>
    </div>
  );
}
