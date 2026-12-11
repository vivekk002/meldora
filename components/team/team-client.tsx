"use client";

import { useState } from "react";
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
  token: string;
  expiresAt: string;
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
  const [copied, setCopied] = useState(false);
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
    setActionError("");
    try {
      const response = await fetch(`/api/v1/workspace/members/${memberId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "Could not change the role.");
      await reloadMembers();
    } catch (error) { setActionError(error instanceof Error ? error.message : "Could not change the role."); }
  };

  const removeMember = async (memberId: string) => {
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
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Team</h1>
          <p className="break-words text-muted-foreground">{workspaceName}</p>
        </div>
        {isAdmin && (
          <Button onClick={() => setInviteOpen(true)}>
            <Plus className="h-4 w-4" /> Invite Member
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Members ({members.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3">
            {members.map((member) => (
              <div
                key={member.id}
                className="flex flex-wrap items-center gap-3 border-b py-3 last:border-0 sm:flex-nowrap"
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
                <span className="text-xs text-muted-foreground hidden sm:block">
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

      {isAdmin && invitations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending Invitations ({invitations.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center gap-3 border-b py-3 last:border-0 sm:flex-nowrap"
                >
                  <div className="flex min-w-0 flex-1 basis-full flex-col sm:basis-auto">
                    <span className="text-sm font-medium truncate">
                      {inv.email}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {inv.role.toLowerCase()} · expires{" "}
                      {format(new Date(inv.expiresAt), "MMM d, yyyy")}
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copy(`/invite/${inv.token}`)}
                  >
                    {copied ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    Copy link
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Revoke invitation for ${inv.email}`} onClick={() => { setRevokeError(""); setRevokeTarget(inv); }}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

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
            <DialogTitle className="text-xl font-semibold mb-1">
              Invite Member
            </DialogTitle>
            <DialogDescription className="mb-4 text-sm text-muted-foreground">Invite someone to join this workspace.</DialogDescription>
            {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
            {inviteUrl ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-muted-foreground">
                  Share this link with the invitee:
                </p>
                <div className="flex gap-2">
                  <Input
                    readOnly
                    value={`${window.location.origin}${inviteUrl}`}
                  />
                  <Button onClick={() => copy(inviteUrl)} aria-label="Copy invitation link">
                    {copied ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <Button
                  variant="outline"
                  className="mt-2"
                  onClick={() => {
                    setInviteOpen(false);
                    setInviteUrl("");
                  }}
                >
                  Done
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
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
                <div className="flex justify-end gap-2">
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
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
