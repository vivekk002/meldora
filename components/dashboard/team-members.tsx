import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Avatar, AvatarImage, AvatarFallback } from "../ui/avatar";

interface TeamMemberItem {
  id: string;
  role: string;
  user: {
    name: string | null;
    email: string;
    image: string | null;
  };
}

function getInitials(name: string | null, email: string) {
  if (name) {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

export default function TeamMembers({
  members,
}: {
  members: TeamMemberItem[];
}) {
  return (
    <Card className="gap-0 rounded-none border-0 border-t border-border bg-transparent py-0 shadow-none xl:border-t-0 xl:border-l xl:pl-6">
      <CardHeader className="border-b border-border px-0 pb-4">
        <CardTitle className="text-lg font-medium">Team members</CardTitle>
      </CardHeader>
      <CardContent className="px-0 pt-5">
        {members.length === 0 ? (
          <p className="text-sm text-muted-foreground">No members yet</p>
        ) : (
          <div className="flex flex-col gap-4">
            {members.map((member) => (
              <div key={member.id} className="flex items-center gap-2">
                <Avatar className="size-8">
                  <AvatarImage src={member.user.image ?? undefined} />
                  <AvatarFallback>
                    {getInitials(member.user.name, member.user.email)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-sm font-medium truncate">
                    {member.user.name ?? member.user.email}
                  </span>
                  <span className="text-xs text-muted-foreground truncate">
                    {member.user.email}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground capitalize">
                  {member.role.toLowerCase()}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
