import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";

interface TeamMemberItem {
  id: string;
  role: string;
  user: { name: string | null; email: string; image: string | null };
}

function initials(name: string | null, email: string) {
  return name?.split(" ").filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || email.slice(0, 2).toUpperCase();
}

export default function TeamMembers({ members }: { members: TeamMemberItem[] }) {
  return <section aria-labelledby="workspace-team-heading" className="min-w-0">
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4"><div><h2 id="workspace-team-heading" className="text-lg font-semibold">Team</h2><p className="mt-1 text-sm text-muted-foreground">People in this workspace.</p></div><Link href="/dashboard/team" className="inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">View team</Link></div>
    {members.length === 0 ? <p className="py-5 text-sm text-muted-foreground">No members yet.</p> : <ul className="divide-y divide-border">{members.slice(0, 5).map((member) => <li key={member.id} className="flex items-center gap-3 py-3"><Avatar className="size-9 shrink-0"><AvatarImage src={member.user.image ?? undefined} alt="" /><AvatarFallback>{initials(member.user.name, member.user.email)}</AvatarFallback></Avatar><div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{member.user.name || member.user.email}</p>{member.user.name && <p className="break-all text-xs text-muted-foreground">{member.user.email}</p>}</div><span className="shrink-0 text-xs capitalize text-muted-foreground">{member.role.toLowerCase()}</span></li>)}</ul>}
    {members.length > 5 && <p className="pt-3 text-sm text-muted-foreground">{members.length - 5} more {members.length - 5 === 1 ? "member" : "members"} in this workspace.</p>}
  </section>;
}
