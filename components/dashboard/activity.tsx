import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";

interface ActivityItem {
  id: string;
  type: string;
  createdAt: Date;
  user: { name: string | null; image: string | null };
  task: { title: string; project: { name: string } | null } | null;
  document: { title: string; project: { name: string } | null } | null;
}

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
  return <section aria-labelledby="recent-activity-heading" className="min-w-0">
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4"><div><h2 id="recent-activity-heading" className="text-lg font-semibold">Recent activity</h2><p className="mt-1 text-sm text-muted-foreground">Updates from projects you can access.</p></div></div>
    {activities.length === 0 ? <div className="py-6"><p className="text-sm font-medium">No activity yet</p><p className="mt-1 max-w-md text-sm leading-6 text-muted-foreground">Updates will appear here when your team creates or changes work in a project.</p><Link href="/dashboard/projects" className="mt-3 inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">Explore projects</Link></div> : <ul className="divide-y divide-border">{activities.map((activity) => {
      const work = activity.task ?? activity.document;
      return <li key={activity.id} className="flex items-start gap-3 py-4"><Avatar className="size-9 shrink-0"><AvatarImage src={activity.user.image ?? undefined} alt="" /><AvatarFallback>{initials(activity.user.name)}</AvatarFallback></Avatar><div className="min-w-0 flex-1"><p className="break-words text-sm leading-6"><span className="font-medium">{activity.user.name || "A teammate"}</span> <span className="text-muted-foreground">{labels[activity.type] || "updated work"}</span>{work?.title && <>: <span className="font-medium">{work.title}</span></>}</p><div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">{work?.project?.name && <span className="break-words">{work.project.name}</span>}<time dateTime={new Date(activity.createdAt).toISOString()}>{formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}</time></div></div></li>;
    })}</ul>}
  </section>;
}
