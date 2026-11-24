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
    <Card>
      <CardHeader>
        <CardTitle>Team Members</CardTitle>
      </CardHeader>
      <CardContent>
        {members.length === 0 ? (
          <p className="text-sm text-muted-foreground">No members yet</p>
        ) : (
          <div className="flex flex-col gap-3">
            {members.map((member) => (
              <div key={member.id} className="flex items-center gap-2">
                <Avatar>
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
