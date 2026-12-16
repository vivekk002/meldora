"use client";

import { useReverification, useUser } from "@clerk/nextjs";
import type { ExternalAccountResource, OAuthStrategy } from "@clerk/nextjs/types";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const providers: { strategy: OAuthStrategy; name: string; key: string }[] = [
  { strategy: "oauth_google", name: "Google", key: "google" },
  { strategy: "oauth_github", name: "GitHub", key: "github" },
];

export function ConnectedAccounts() {
  const { user } = useUser();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [removing, setRemoving] = useState<ExternalAccountResource | null>(null);
  const connect = useReverification(async (strategy: OAuthStrategy) => {
    if (!user) throw new Error("Sign in again to continue.");
    return user.createExternalAccount({ strategy, redirectUrl: "/dashboard/account" });
  });
  const disconnect = useReverification(async (account: ExternalAccountResource) => account.destroy());
  async function add(strategy: OAuthStrategy) {
    setBusy(true); setMessage("");
    try {
      const account = await connect(strategy);
      const redirect = account.verification?.externalVerificationRedirectURL;
      if (redirect) window.location.assign(redirect.href);
      else { await user?.reload(); setMessage("Account connection started."); }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not connect account."); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!removing) return;
    setBusy(true); setMessage("");
    try { await disconnect(removing); await user?.reload(); setRemoving(null); setMessage("Account disconnected."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not disconnect account."); }
    finally { setBusy(false); }
  }
  if (!user) return null;
  return <section className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6">
    <h2 className="text-lg font-semibold">Connected accounts</h2>
    {providers.map((provider) => {
      const account = user.externalAccounts.find((item) => item.provider.replace(/^oauth_/, "") === provider.key);
      return <div key={provider.key} className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>{provider.name} · {account ? account.verification?.status === "verified" ? "Connected" : "Verification needed" : "Not connected"}</span>
        <span className="flex gap-2">
          {account?.verification?.status !== "verified" && account?.verification?.externalVerificationRedirectURL && <Button asChild type="button" size="sm" variant="outline"><a href={account.verification.externalVerificationRedirectURL.href}>Verify</a></Button>}
          {account ? <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setMessage(""); setRemoving(account); }}>Disconnect</Button> : <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void add(provider.strategy)}>Connect</Button>}
        </span>
      </div>;
    })}
    {message && !removing && <p role="status" className="text-sm">{message}</p>}
    <Dialog open={!!removing} onOpenChange={(open) => { if (!open && !busy) setRemoving(null); }}>
      <DialogContent><DialogHeader><DialogTitle>Disconnect account?</DialogTitle><DialogDescription>You may no longer be able to sign in with this provider.</DialogDescription></DialogHeader>
        {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
        <DialogFooter><Button variant="outline" disabled={busy} onClick={() => setRemoving(null)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={() => void remove()}>Disconnect</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </section>;
}
