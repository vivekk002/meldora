import { Button } from "../ui/button";
import Link from "next/link";
import { ArrowRight, FilePlus2, ListPlus, UserPlus } from "lucide-react";

const actions = [
  { label: "New Document", href: "/dashboard/documents", icon: FilePlus2 },
  { label: "Create Task", href: "/dashboard/tasks", icon: ListPlus },
  { label: "Invite Member", href: "/dashboard/team", icon: UserPlus },
];

export default function QuickActions() {
  return (
    <div
      role="group"
      aria-label="Quick actions"
      className="flex flex-wrap gap-2"
    >
      {actions.map(({ label, href, icon: Icon }) => (
        <Button
          key={label}
          variant="outline"
          asChild
          className="h-10 justify-start border-border/80 bg-background/80 hover:border-primary/30 hover:bg-primary/5"
        >
          <Link href={href}>
            <Icon aria-hidden="true" className="mr-2 h-4 w-4 text-primary" />
            <span>{label}</span>
            <ArrowRight
              aria-hidden="true"
              className="ml-2 h-4 w-4 text-muted-foreground"
            />
          </Link>
        </Button>
      ))}
    </div>
  );
}
