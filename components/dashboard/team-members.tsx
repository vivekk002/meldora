import Link from "./intent-link";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";

interface TeamMemberItem {
  id: string;
  role: string;
  user: { name: string | null; email: string; image: string | null };
}

const PREVIEW_LIMIT = 5;

function initials(name: string | null, email: string) {
  return name?.split(" ").filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || email.slice(0, 2).toUpperCase();
}

export default function TeamMembers({ members, isAdmin }: { members: TeamMemberItem[]; isAdmin?: boolean }) {
  const visible = members.slice(0, PREVIEW_LIMIT);
  const hiddenCount = Math.max(0, members.length - PREVIEW_LIMIT);

  return <section aria-labelledby="workspace-team-heading" className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3"><div><h2 id="workspace-team-heading" className="text-base font-semibold">Team <span aria-hidden="true" className="ml-1 text-xs font-normal tabular-nums text-muted-foreground">{members.length}</span></h2><p className="mt-0.5 text-xs text-muted-foreground">People in this workspace.</p></div><div className="flex items-center gap-3">{isAdmin && members.length <= 1 && <Link href="/dashboard/team" className="inline-flex min-h-8 items-center text-xs font-medium text-muted-foreground hover:text-foreground">Invite</Link>}<Link href="/dashboard/team" className="inline-flex min-h-8 items-center text-xs font-medium text-primary underline-offset-4 hover:underline">View team</Link></div></div>
    {members.length === 0 ? <p className="mt-3.5 rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">No members yet.</p> : <>
      <ul className="divide-y divide-border/70">{visible.map((member) => <li key={member.id} className="flex items-center gap-3 py-2.5 last:pb-0"><Avatar className="size-8 shrink-0"><AvatarImage src={member.user.image ?? undefined} alt="" /><AvatarFallback className="text-xs">{initials(member.user.name, member.user.email)}</AvatarFallback></Avatar><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{member.user.name || member.user.email}</p>{member.user.name && <p className="truncate text-xs text-muted-foreground">{member.user.email}</p>}</div><span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium capitalize text-muted-foreground">{member.role.toLowerCase()}</span></li>)}</ul>
      {hiddenCount > 0 && <div className="mt-3.5 border-t border-border/70 pt-3"><Link href="/dashboard/team" className="inline-flex min-h-8 items-center text-xs font-medium tabular-nums text-primary underline-offset-4 hover:underline">See {hiddenCount} more</Link></div>}
    </>}
  </section>;
}
