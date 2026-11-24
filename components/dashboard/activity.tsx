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
    <Card>
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
      </CardHeader>
      <CardContent className="max-h-[350px] overflow-y-auto">
        {activities.length === 0 ? (
          <p className="text-sm text-muted-foreground">No recent activity</p>
        ) : (
          <div className="flex flex-col gap-4">
            {activities.map((activity) => (
              <div key={activity.id} className="flex items-center gap-3">
                <Avatar>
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
