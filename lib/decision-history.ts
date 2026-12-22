type Snapshot = {
  title?: string; status?: string; context?: string; question?: string; outcome?: string; rationale?: string;
  alternatives?: string[]; owner?: { name?: string }; effectiveDate?: string; reviewDate?: string;
  participants?: { user?: { name?: string }; userId: string }[];
  links?: { task?: { title: string }; document?: { title: string } }[];
  replacement?: { replacementId: string };
};

function display(snapshot: Snapshot) {
  return {
    Title: snapshot.title, Status: snapshot.status, Question: snapshot.question,
    Context: snapshot.context, Alternatives: snapshot.alternatives?.join("\n"),
    Decision: snapshot.outcome, Rationale: snapshot.rationale, Owner: snapshot.owner?.name,
    Participants: snapshot.participants?.map(p => p.user?.name || "Unnamed member").sort().join(", "),
    "Effective date": snapshot.effectiveDate?.slice(0, 10),
    "Review date": snapshot.reviewDate?.slice(0, 10),
    "Linked work": snapshot.links?.map(l => l.task ? "Task · " + l.task.title : "Document · " + l.document?.title).sort().join("\n"),
    "Superseded by": snapshot.replacement?.replacementId,
  };
}

export function compareDecisions(before: Snapshot, after: Snapshot) {
  const from = display(before);
  const to = display(after);
  return (Object.keys(from) as (keyof typeof from)[]).flatMap(field => {
    const previous = from[field] || "";
    const current = to[field] || "";
    return previous === current ? [] : [{ field, previous, current }];
  });
}
