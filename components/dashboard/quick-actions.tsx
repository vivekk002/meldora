import { Button } from "../ui/button";
import Link from "next/link";
import { FilePlus2, ListPlus, UserPlus } from "lucide-react";

const actions = [
  { label: "New document", href: "/dashboard/documents", icon: FilePlus2 },
  { label: "New task", href: "/dashboard/tasks", icon: ListPlus },
  { label: "Invite", href: "/dashboard/team", icon: UserPlus },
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
          variant={label === "New document" ? "default" : "outline"}
          asChild
          className="h-10 justify-start"
        >
          <Link href={href}>
            <Icon aria-hidden="true" className="size-4" strokeWidth={1.7} />
            <span>{label}</span>
          </Link>
        </Button>
      ))}
    </div>
  );
}
