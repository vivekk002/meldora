import type { TaskItem } from "@/types/types";

export type AssigneeOption = { id: string; label: string };

export function assignedNames(task: TaskItem, members: AssigneeOption[]) {
  return task.assignees?.map(a => members.find(m => m.id === a.userId)?.label || a.user.name || "Former member").join(", ") || "Unassigned";
}

export function Assignees({ members, ids, onChange }: { members: AssigneeOption[]; ids: string[]; onChange: (ids: string[]) => void }) {
  const former = ids.filter(id => !members.some(m => m.id === id)).map(id => ({ id, label: "Former member (remove to reassign)" }));
  return <fieldset className="space-y-1">
    <legend className="text-sm font-medium">Assignees</legend>
    <div className="max-h-36 overflow-auto rounded-md border px-3 py-1">
      {[...members, ...former].map(m => <label key={m.id} className="flex min-h-9 items-center gap-2 break-all text-sm">
        <input type="checkbox" checked={ids.includes(m.id)} onChange={e => onChange(e.target.checked ? [...ids, m.id] : ids.filter(id => id !== m.id))} />
        {m.label}
      </label>)}
    </div>
  </fieldset>;
}
