import { Priority, TaskStatus } from "@prisma/client";
import { ThemeProviderProps as NextThemesProviderProps } from "next-themes";

export interface ThemeProviderProps extends NextThemesProviderProps {
  children: React.ReactNode;
}

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: Priority;
  dueDate?: string | null;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  creator: { name: string | null };
}
