import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { History } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";

interface ActivityItem {
  id: string;
  type: string;
  createdAt: Date;
  user: { name: string | null; image: string | null };
  task: { title: string; project: { name: string } | null } | null;
  document: { title: string; project: { name: string } | null } | null;
}

const PREVIEW_LIMIT = 5;

const labels: Record<string, string> = {
  DOCUMENT_CREATED: "created a document",
  DOCUMENT_UPDATED: "updated a document",
  TASK_CREATED: "created a task",
  TASK_UPDATED: "updated a task",
  TASK_COMPLETED: "completed a task",
};

function initials(name: string | null) {
  return name?.split(" ").filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "?";
}

export default function Activity({ activities }: { activities: ActivityItem[] }) {
  const visible = activities.slice(0, PREVIEW_LIMIT);
  const hasMore = activities.length > PREVIEW_LIMIT;

  return <section aria-labelledby="recent-activity-heading" className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3"><div><h2 id="recent-activity-heading" className="text-base font-semibold">Recent activity</h2><p className="mt-0.5 text-xs text-muted-foreground">Updates from projects you can access.</p></div><Link href="/dashboard/timeline" className="inline-flex min-h-8 items-center text-xs font-medium text-primary underline-offset-4 hover:underline">View timeline</Link></div>
    {activities.length === 0 ? <div className="mt-3.5 flex items-start gap-3 rounded-lg border border-dashed border-border p-4"><History className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" /><div><p className="text-sm font-medium">No activity yet</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Updates will appear here when your team creates or changes work in a project. <Link href="/dashboard/projects" className="text-primary underline underline-offset-4">Explore projects</Link></p></div></div> : <>
      <ul className="divide-y divide-border/70">{visible.map((activity) => {
        const work = activity.task ?? activity.document;
        return <li key={activity.id} className="flex items-start gap-3 py-3 last:pb-0"><Avatar className="size-8 shrink-0"><AvatarImage src={activity.user.image ?? undefined} alt="" /><AvatarFallback className="text-xs">{initials(activity.user.name)}</AvatarFallback></Avatar><div className="min-w-0 flex-1"><p className="break-words text-sm leading-5"><span className="font-medium">{activity.user.name || "A teammate"}</span> <span className="text-muted-foreground">{labels[activity.type] || "updated work"}</span>{work?.title && <>: <span className="font-medium">{work.title}</span></>}</p><div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">{work?.project?.name && <><span className="break-words">{work.project.name}</span><span aria-hidden="true">·</span></>}<time className="tabular-nums" dateTime={new Date(activity.createdAt).toISOString()}>{formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}</time></div></div></li>;
      })}</ul>
      {hasMore && <div className="mt-3.5 border-t border-border/70 pt-3"><Link href="/dashboard/timeline" className="inline-flex min-h-8 items-center text-xs font-medium text-primary underline-offset-4 hover:underline">See more</Link></div>}
    </>}
  </section>;
}
