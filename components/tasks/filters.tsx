"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Button } from "../ui/button";
import { X } from "lucide-react";

interface FiltersProps {
  priority: string;
  status: string;
  onPriorityChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onClear: () => void;
}

export default function Filters({
  priority,
  status,
  onPriorityChange,
  onStatusChange,
  onClear,
}: FiltersProps) {
  const hasFilters = priority !== "all" || status !== "all";

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <Select value={priority} onValueChange={onPriorityChange}>
        <SelectTrigger className="min-w-0 flex-1 sm:w-36 sm:flex-none" aria-label="Filter by priority">
          <SelectValue placeholder="Priority" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Priorities</SelectItem>
          <SelectItem value="LOW">Low</SelectItem>
          <SelectItem value="MEDIUM">Medium</SelectItem>
          <SelectItem value="HIGH">High</SelectItem>
          <SelectItem value="URGENT">Urgent</SelectItem>
        </SelectContent>
      </Select>

      <Select value={status} onValueChange={onStatusChange}>
        <SelectTrigger className="min-w-0 flex-1 sm:w-36 sm:flex-none" aria-label="Filter by status">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Statuses</SelectItem>
          <SelectItem value="TODO">Todo</SelectItem>
          <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
          <SelectItem value="IN_REVIEW">In Review</SelectItem>
          <SelectItem value="COMPLETED">Completed</SelectItem>
        </SelectContent>
      </Select>

      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={onClear}>
          <X className="h-4 w-4" /> Clear
        </Button>
      )}
    </div>
  );
}
