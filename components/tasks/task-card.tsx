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

const PRIORITY_VARIANT: Record<string, "destructive" | "default" | "secondary" | "outline"> = {
  URGENT: "destructive",
  HIGH: "default",
  MEDIUM: "secondary",
  LOW: "outline",
};

export default function TaskCard({
  task,
  onClick,
}: {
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
      className="border rounded-lg p-4 shadow-sm hover:shadow-lg transition-shadow cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <CardHeader>
        <CardTitle>{task.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <CardDescription>
          {task.description ?? "No description"}
        </CardDescription>
      </CardContent>
      <CardFooter className="flex justify-between items-center text-sm">
        <div className="flex items-center text-muted-foreground">
          <Calendar className="w-4 h-4 mr-2" />
          <span>
            {task.dueDate
              ? format(new Date(task.dueDate), "MMM d, yyyy")
              : "No due date"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={PRIORITY_VARIANT[task.priority] ?? "outline"}>
            {task.priority.toLowerCase()}
          </Badge>
          <Badge variant={task.status === "COMPLETED" ? "default" : "outline"}>
            {task.status.replace(/_/g, " ")}
          </Badge>
        </div>
      </CardFooter>
    </Card>
  );
}
