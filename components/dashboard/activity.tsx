import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { formatDistanceToNow } from "date-fns";

interface ActivityUser {
  name: string | null;
  image: string | null;
}

interface ActivityItem {
  id: string;
  type: string;
  createdAt: Date;
  user: ActivityUser;
}

const ACTIVITY_LABELS: Record<string, string> = {
  DOCUMENT_CREATED: "created a document",
  DOCUMENT_UPDATED: "updated a document",
  TASK_CREATED: "created a task",
  TASK_UPDATED: "updated a task",
  TASK_COMPLETED: "completed a task",
  MEMBER_JOINED: "joined the workspace",
  COMMENT_ADDED: "added a comment",
};

function getInitials(name: string | null) {
  if (!name) return "?";
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function Activity({ activities }: { activities: ActivityItem[] }) {
  return (
    <Card className="gap-0 rounded-none border-0 bg-transparent py-0 shadow-none">
      <CardHeader className="border-b border-border px-0 pb-4">
        <CardTitle className="text-lg font-medium">Recent activity</CardTitle>
      </CardHeader>
      <CardContent className="max-h-[350px] overflow-y-auto px-0 pt-5">
        {activities.length === 0 ? (
          <p className="text-sm text-muted-foreground">No recent activity</p>
        ) : (
          <div className="relative flex flex-col gap-0 before:absolute before:bottom-5 before:left-[15px] before:top-5 before:w-px before:bg-border">
            {activities.map((activity) => (
              <div key={activity.id} className="relative flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <span aria-hidden="true" className="absolute left-[12px] top-1/2 size-2 -translate-y-1/2 rounded-full border-2 border-background bg-primary" />
                <Avatar className="ml-8 size-8 ring-2 ring-background">
                  <AvatarImage src={activity.user.image ?? undefined} />
                  <AvatarFallback>{getInitials(activity.user.name)}</AvatarFallback>
                </Avatar>
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex flex-row justify-between gap-2">
                    <span className="text-sm font-medium truncate">
                      {activity.user.name ?? "Unknown"}
                    </span>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {formatDistanceToNow(new Date(activity.createdAt), {
                        addSuffix: true,
                      })}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {ACTIVITY_LABELS[activity.type] ?? activity.type}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
