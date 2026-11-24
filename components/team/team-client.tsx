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

  const reloadMembers = async () => {
    const res = await fetch("/api/v1/workspace");
    if (res.ok) {
      const data = await res.json();
      setMembers(data.members);
    }
  };

  const reloadInvitations = async () => {
    const res = await fetch("/api/v1/workspace/invite");
    if (res.ok) setInvitations(await res.json());
  };

  const changeRole = async (memberId: string, role: string) => {
    await fetch(`/api/v1/workspace/members/${memberId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    reloadMembers();
  };

  const removeMember = async (memberId: string) => {
    const res = await fetch(`/api/v1/workspace/members/${memberId}`, {
      method: "DELETE",
    });
    if (res.ok) reloadMembers();
  };

  const createInvite = async () => {
    if (!inviteEmail.trim()) return;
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
        reloadInvitations();
      }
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
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Team</h1>
          <p className="text-muted-foreground">{workspaceName}</p>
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
                className="flex items-center gap-3 py-2 border-b last:border-0"
              >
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
                <span className="text-xs text-muted-foreground hidden sm:block">
                  Joined {format(new Date(member.joinedAt), "MMM d, yyyy")}
                </span>
                {isAdmin ? (
                  <Select
                    value={member.role}
                    onValueChange={(role) => changeRole(member.id, role)}
                  >
                    <SelectTrigger className="w-28">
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
                  className="flex items-center gap-3 py-2 border-b last:border-0"
                >
                  <div className="flex flex-col flex-1 min-w-0">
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
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {inviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-background p-6 rounded-lg shadow-lg max-w-md w-full border border-border">
            <h2 className="text-xl font-semibold mb-4 text-primary">
              Invite Member
            </h2>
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
                  <Button onClick={() => copy(inviteUrl)}>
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
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="colleague@example.com"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label>Role</Label>
                  <Select value={inviteRole} onValueChange={setInviteRole}>
                    <SelectTrigger className="w-full">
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
          </div>
        </div>
      )}
    </div>
  );
}
