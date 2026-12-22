import type { TaskItem } from "@/types/types";

export type TaskFields = Pick<TaskItem, "title" | "description" | "priority" | "status" | "dueDate">;

export function taskChanges(base: TaskItem, draft: TaskFields) {
  return {
    ...(draft.title !== base.title && { title: draft.title }),
    ...(draft.description !== base.description && { description: draft.description }),
    ...(draft.status !== base.status && { status: draft.status }),
    ...(draft.priority !== base.priority && { priority: draft.priority }),
    ...(draft.dueDate !== base.dueDate && { dueDate: draft.dueDate }),
  };
}
