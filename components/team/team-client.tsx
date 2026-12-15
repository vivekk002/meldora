"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Plus, Copy, Trash2, Check } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Badge } from "../ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { WorkPage, WorkPageHeader } from "@/components/dashboard/work-page";

interface MemberItem {
  id: string;
  role: string;
  joinedAt: string;
  user: { id: string; name: string | null; email: string; image: string | null };
}

interface InvitationItem {
  id: string;
  email: string;
  role: string;
  token: string | null;
  expiresAt: string;
  isExpired: boolean;
}

export default function TeamClient({
  workspaceName,
  isAdmin,
  currentUserId,
  initialMembers,
  initialInvitations,
}: {
  workspaceName: string;
  isAdmin: boolean;
  currentUserId: string;
  initialMembers: MemberItem[];
  initialInvitations: InvitationItem[];
}) {
  const [members, setMembers] = useState<MemberItem[]>(initialMembers);
  const [invitations, setInvitations] =
    useState<InvitationItem[]>(initialInvitations);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("MEMBER");
  const [inviteUrl, setInviteUrl] = useState("");
  const [copiedPath, setCopiedPath] = useState("");
  const [loading, setLoading] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<InvitationItem | null>(null);
  const [revokeError, setRevokeError] = useState("");
  const [revoking, setRevoking] = useState(false);
  const [actionError, setActionError] = useState("");

  const revokeInvitation = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    setRevokeError("");
    try {
      const res = await fetch(`/api/v1/workspace/invite/by-id/${encodeURIComponent(revokeTarget.id)}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Could not revoke invitation.");
      }
      setInvitations((current) => current.filter((inv) => inv.id !== revokeTarget.id));
      setRevokeTarget(null);
    } catch (error) {
      setRevokeError(error instanceof Error ? error.message : "Could not revoke invitation.");
    } finally { setRevoking(false); }
  };

  const reloadMembers = async () => {
    const res = await fetch("/api/v1/workspace");
    if (!res.ok) throw new Error("Changes were saved, but the team list could not be refreshed.");
    const data = await res.json();
    setMembers(data.members);
  };

  const reloadInvitations = async () => {
    const res = await fetch("/api/v1/workspace/invite");
    if (!res.ok) throw new Error("The invitation list could not be refreshed.");
    setInvitations(await res.json());
  };

  const changeRole = async (memberId: string, role: string) => {
    const member = members.find((item) => item.id === memberId);
    if (!member || member.role === role) return;
    const effect = role === "ADMIN" ? "Workspace admins can manage members and access every project." : role === "VIEWER" ? "Workspace viewers cannot make project changes, even when their project role grants them." : "Project access depends on their assigned project roles.";
    if (!window.confirm(`Change ${member.user.name || member.user.email}'s workspace role from ${member.role.toLowerCase()} to ${role.toLowerCase()}? ${effect} Existing project roles remain assigned.`)) return;
    setActionError("");
    try {
      const response = await fetch(`/api/v1/workspace/members/${memberId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "Could not change the role.");
      await reloadMembers();
    } catch (error) { setActionError(error instanceof Error ? error.message : "Could not change the role."); }
  };

  const removeMember = async (memberId: string) => {
    const member = members.find((item) => item.id === memberId);
    if (!member || !window.confirm(`Remove ${member.user.name || member.user.email} from ${workspaceName}? They will lose workspace and project access.`)) return;
    setActionError("");
    try {
      const res = await fetch(`/api/v1/workspace/members/${memberId}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || "Could not remove the member.");
      await reloadMembers();
    } catch (error) { setActionError(error instanceof Error ? error.message : "Could not remove the member."); }
  };

  const createInvite = async () => {
    if (!inviteEmail.trim()) return;
    setActionError("");
    setLoading(true);
    try {
      const res = await fetch("/api/v1/workspace/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      });
      if (res.ok) {
        const data = await res.json();
        setInviteUrl(data.inviteUrl);
        setInviteEmail("");
        await reloadInvitations();
      } else throw new Error((await res.json().catch(() => null))?.error || "Could not create the invitation.");
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not create the invitation.");
    } finally {
      setLoading(false);
    }
  };

  const copy = async (path: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setCopiedPath(path);
      setTimeout(() => setCopiedPath((current) => current === path ? "" : current), 2000);
      setActionError("");
    } catch {
      setActionError("Could not copy the invitation link. Try again or copy it from the invitation dialog.");
    }
  };

  async function copyActiveInvitation(invitation: InvitationItem) {
    if (!invitation.token) return;
    try {
      const response = await fetch(`/api/v1/workspace/invite/${encodeURIComponent(invitation.token)}`, { cache: "no-store" });
      if (response.status === 404 || response.status === 410) {
        setActionError("This invitation is no longer usable. Create a new link if it is still needed.");
        await reloadInvitations();
        return;
      }
      if (!response.ok) throw new Error();
      await copy(`/invite/${invitation.token}`);
    } catch { setActionError("Could not verify the invitation. Check your connection and try again."); }
  }

  return (
    <WorkPage>
      <WorkPageHeader
        context={workspaceName}
        title="Team"
        description="Manage workspace members, roles and invitation links."
        actions={isAdmin && (
          <Button onClick={() => setInviteOpen(true)}>
            <Plus className="size-4" /> Invite Member
          </Button>
        )}
      />
      {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}

      <Card>
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="tabular-nums">Members ({members.length})</CardTitle>
          <p className="text-sm text-muted-foreground">Workspace roles set the overall access level; project roles determine access to individual projects.</p>
        </CardHeader>
        <CardContent>
          <div className="mb-4 rounded-lg border border-border bg-muted/30 p-4">
            <ul className="space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Admin:</strong> manages workspace members and invitations and can access all projects.</li>
              <li><strong className="text-foreground">Member:</strong> project access and actions depend on assigned project roles.</li>
              <li><strong className="text-foreground">Viewer:</strong> can view allowed project work and chat, but project write permissions are not effective.</li>
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">GitHub repository access is checked separately. Every workspace must retain at least one admin.</p>
          </div>
          <div className="divide-y divide-border">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex flex-wrap items-center gap-3 py-3.5 last:pb-0 sm:flex-nowrap"
              >
                <div className="flex min-w-0 flex-1 basis-full items-center gap-3 sm:basis-auto">
                <Avatar>
                  <AvatarImage src={member.user.image ?? undefined} />
                  <AvatarFallback>
                    {(member.user.name ?? member.user.email)
                      .charAt(0)
                      .toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-sm font-medium truncate">
                    {member.user.name ?? member.user.email}
                    {member.user.id === currentUserId && " (you)"}
                  </span>
                  <span className="text-xs text-muted-foreground truncate">
                    {member.user.email}
                  </span>
                </div>
                </div>
                <span className="hidden text-xs tabular-nums text-muted-foreground sm:block">
                  Joined {format(new Date(member.joinedAt), "MMM d, yyyy")}
                </span>
                {isAdmin ? (
                  <Select
                    value={member.role}
                    onValueChange={(role) => changeRole(member.id, role)}
                  >
                    <SelectTrigger className="w-28" aria-label={`Role for ${member.user.name || member.user.email}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="MEMBER">Member</SelectItem>
                      <SelectItem value="VIEWER">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Badge variant="outline" className="capitalize">
                    {member.role.toLowerCase()}
                  </Badge>
                )}
                {isAdmin && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeMember(member.id)}
                    aria-label="Remove member"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {isAdmin && (
        <Card id="workspace-invitations">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle>Workspace invitation links</CardTitle>
            <p className="text-sm text-muted-foreground">Links created for {workspaceName}. Meldora does not send invitation emails; share each link with its intended recipient.</p>
          </CardHeader>
          <CardContent>
            {invitations.length === 0 ? <p className="text-sm text-muted-foreground">No active or expired invitation links.</p> : <ul className="divide-y divide-border">
              {invitations.map((inv) => <li key={inv.id} className="flex flex-wrap items-center gap-3 py-4 sm:flex-nowrap">
                <div className="min-w-0 flex-1 basis-full sm:basis-auto"><p className="break-all text-sm font-medium">{inv.email}</p><p className="mt-1 text-xs tabular-nums text-muted-foreground"><span className="capitalize">{inv.role.toLowerCase()}</span> - {inv.isExpired ? "Expired on" : "Active - expires"} {new Date(inv.expiresAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" })} UTC</p>{inv.isExpired && <p className="mt-1 text-xs text-muted-foreground">Create a new invitation if the person still needs access.</p>}</div>
                {!inv.isExpired && inv.token && <><Button variant="outline" size="sm" aria-label={`Copy invitation link for ${inv.email}`} onClick={() => void copyActiveInvitation(inv)}>{copiedPath === `/invite/${inv.token}` ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copiedPath === `/invite/${inv.token}` ? "Copied" : "Copy link"}</Button><Button variant="ghost" size="icon" aria-label={`Revoke invitation for ${inv.email}`} onClick={() => { setRevokeError(""); setRevokeTarget(inv); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></>}
              </li>)}
            </ul>}
            <p className="mt-4 text-xs leading-5 text-muted-foreground">Accepted and revoked invitations are removed from this list. Showing up to 100 recent links.</p>
          </CardContent>
        </Card>
      )}
      <p className="text-sm text-muted-foreground">Looking for invitations addressed to you? <Link href="/dashboard/invitations" className="text-primary underline underline-offset-4">View your invitations</Link>.</p>

      <Dialog open={!!revokeTarget} onOpenChange={(open) => { if (!open && !revoking) setRevokeTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke invitation?</DialogTitle>
            <DialogDescription>The invitation for {revokeTarget?.email} will no longer work.</DialogDescription>
          </DialogHeader>
          {revokeError && <p role="alert" className="text-sm text-destructive">{revokeError}</p>}
          <DialogFooter>
            <Button variant="outline" disabled={revoking} onClick={() => setRevokeTarget(null)}>Cancel</Button>
            <Button variant="destructive" disabled={revoking} onClick={() => void revokeInvitation()}>{revoking ? "Revoking..." : "Revoke invitation"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {inviteOpen && (
        <Dialog open={inviteOpen} onOpenChange={(open) => { setInviteOpen(open); if (!open) setInviteUrl(""); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-xl font-semibold">
                Invite Member
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">Create a link for someone to join this workspace. Share it with them; Meldora does not send an email.</DialogDescription>
            </DialogHeader>
            {actionError && <p role="alert" className="mt-3 text-sm text-destructive">{actionError}</p>}
            {inviteUrl ? (
              <div className="mt-4 flex flex-col gap-3">
                <p className="text-sm text-muted-foreground">
                  Share this link with the invitee:
                </p>
                <div className="flex gap-2">
                  <Input
                    readOnly
                    value={`${window.location.origin}${inviteUrl}`}
                  />
                  <Button onClick={() => copy(inviteUrl)} aria-label="Copy invitation link">
                    {copiedPath === inviteUrl ? (
                      <Check className="size-4" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                  </Button>
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setInviteOpen(false);
                      setInviteUrl("");
                    }}
                  >
                    Done
                  </Button>
                </DialogFooter>
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="invite-email">Email</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    autoComplete="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="colleague@example.com"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="invite-role">Role</Label>
                  <Select value={inviteRole} onValueChange={setInviteRole}>
                    <SelectTrigger id="invite-role" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="MEMBER">Member</SelectItem>
                      <SelectItem value="VIEWER">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setInviteOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={createInvite}
                    disabled={loading || !inviteEmail.trim()}
                  >
                    {loading ? "Creating..." : "Create Invite"}
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </WorkPage>
  );
}
