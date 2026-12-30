import { Priority, TaskStatus } from "@prisma/client";
import { ThemeProviderProps as NextThemesProviderProps } from "next-themes";

export interface ThemeProviderProps extends NextThemesProviderProps {
  children: React.ReactNode;
}

export interface TaskItem {
  assignees?: { userId: string; user: { name: string | null } }[];
  version: number;
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  creator: { name: string | null };
  linkedCounts?: {
    decisions: number;
    documents: number;
    pulls: number;
    issues: number;
    deployments: number;
  };
}
