import { format } from "date-fns";
import { Calendar } from "lucide-react";
import { Badge } from "../ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { TaskItem } from "@/types/types";

const PRIORITY_VARIANT: Record<string, "destructive" | "warning" | "secondary" | "outline"> = {
  URGENT: "destructive",
  HIGH: "warning",
  MEDIUM: "secondary",
  LOW: "outline",
};

const STATUS_VARIANT: Record<string, "success" | "warning" | "secondary" | "outline"> = {
  COMPLETED: "success",
  IN_REVIEW: "warning",
  IN_PROGRESS: "secondary",
  TODO: "outline",
};

import { assignedNames, type AssigneeOption } from "./assignees";

export default function TaskCard({
  members,
  task,
  onClick,
}: {
  members: AssigneeOption[];
  task: TaskItem;
  onClick: () => void;
}) {
  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label={`Open task: ${task.title}`}
      onClick={onClick}
      onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onClick(); } }}
      className="min-w-0 cursor-pointer rounded-xl border transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <CardHeader className="min-w-0">
        <CardTitle className="min-w-0 break-words leading-snug">{task.title}</CardTitle>
      </CardHeader>
      <CardContent className="flex-1">
        <CardDescription className="line-clamp-2 break-words text-pretty">
          {task.description ?? "No description"}
        </CardDescription>
        <p className="mt-3 truncate text-xs font-medium">{assignedNames(task, members)}</p>
      </CardContent>
      <CardFooter className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <div className="flex items-center text-muted-foreground">
          <Calendar className="mr-2 size-4 shrink-0" aria-hidden="true" />
          <span className="tabular-nums">
            {task.dueDate
              ? format(new Date(task.dueDate), "MMM d, yyyy")
              : "No due date"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={PRIORITY_VARIANT[task.priority] ?? "outline"} className="capitalize">
            {task.priority.toLowerCase()}
          </Badge>
          <Badge variant={STATUS_VARIANT[task.status] ?? "outline"} className="capitalize">
            {task.status.toLowerCase().replace(/_/g, " ")}
          </Badge>
        </div>
      </CardFooter>
    </Card>
  );
}
