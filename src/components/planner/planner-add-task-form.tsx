"use client";

import { Calendar, Clock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type PlannerAddTaskValues = {
  title: string;
  dueDate: string;
  scheduledTime: string;
};

type PlannerAddTaskFormProps = {
  value: PlannerAddTaskValues;
  onChange: (value: PlannerAddTaskValues) => void;
  onSubmit: () => void;
  disabled?: boolean;
  className?: string;
};

export function PlannerAddTaskForm({
  value,
  onChange,
  onSubmit,
  disabled,
  className,
}: PlannerAddTaskFormProps) {
  return (
    <form
      className={cn("flex w-full flex-col gap-2", className)}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center">
        <Input
          className="h-11 w-full min-w-0 text-base min-[420px]:col-span-2 sm:col-span-1 sm:h-9 sm:min-w-[12rem] sm:flex-1 sm:text-sm"
          placeholder="Add a study task…"
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
          disabled={disabled}
        />
        <label className="relative inline-flex h-11 w-full min-w-0 max-w-full items-center sm:h-9 sm:w-auto sm:min-w-[9.5rem]">
          <Calendar className="pointer-events-none absolute left-3 z-10 h-4 w-4 text-muted sm:left-2.5 sm:h-3.5 sm:w-3.5" />
          <input
            type="date"
            aria-label="Task date"
            disabled={disabled}
            value={value.dueDate}
            onChange={(e) => onChange({ ...value, dueDate: e.target.value })}
            className="h-11 w-full min-w-0 max-w-full appearance-none rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] pl-9 pr-2.5 text-sm text-foreground backdrop-blur-md outline-none transition focus-visible:border-[var(--foreground)]/35 focus-visible:ring-2 focus-visible:ring-foreground/15 sm:h-9 sm:pl-8 sm:pr-2 sm:text-xs"
          />
        </label>
        <label className="relative inline-flex h-11 w-full min-w-0 max-w-full items-center sm:h-9 sm:w-auto sm:min-w-[7.5rem]">
          <Clock className="pointer-events-none absolute left-3 z-10 h-4 w-4 text-muted sm:left-2.5 sm:h-3.5 sm:w-3.5" />
          <input
            type="time"
            aria-label="Task time"
            disabled={disabled}
            value={value.scheduledTime}
            onChange={(e) => onChange({ ...value, scheduledTime: e.target.value })}
            className="h-11 w-full min-w-0 max-w-full appearance-none rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] pl-9 pr-2.5 text-sm text-foreground backdrop-blur-md outline-none transition focus-visible:border-[var(--foreground)]/35 focus-visible:ring-2 focus-visible:ring-foreground/15 sm:h-9 sm:pl-8 sm:pr-2 sm:text-xs"
          />
        </label>
        <Button
          type="submit"
          size="sm"
          className="h-11 w-full shrink-0 px-3.5 min-[420px]:col-span-2 sm:col-span-1 sm:h-9 sm:w-auto"
          disabled={disabled || !value.title.trim()}
          aria-label="Add task"
        >
          <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          <span>Add task</span>
        </Button>
      </div>
    </form>
  );
}

export const EMPTY_PLANNER_ADD_VALUES: PlannerAddTaskValues = {
  title: "",
  dueDate: "",
  scheduledTime: "",
};

export function defaultPlannerAddValues(): PlannerAddTaskValues {
  const now = new Date();
  let h = now.getHours();
  let m = Math.ceil(now.getMinutes() / 5) * 5;
  if (m === 60) {
    m = 0;
    h = (h + 1) % 24;
  }
  return {
    title: "",
    dueDate: [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-"),
    scheduledTime: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
  };
}
