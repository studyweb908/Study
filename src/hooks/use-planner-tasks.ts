"use client";

import { useCallback, useEffect, useState } from "react";
import { plannerApi, type PlannerTaskRecord } from "@/lib/api";

export function usePlannerTasks() {
  const [tasks, setTasks] = useState<PlannerTaskRecord[]>(
    () => plannerApi.peekToday()?.tasks ?? []
  );
  const [weekTasks, setWeekTasks] = useState<PlannerTaskRecord[]>(
    () => plannerApi.peekWeek()?.tasks ?? []
  );
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const cachedToday = plannerApi.peekToday();
    const cachedWeek = plannerApi.peekWeek();
    if (cachedToday) setTasks(cachedToday.tasks);
    if (cachedWeek) setWeekTasks(cachedWeek.tasks);
    const [today, week] = await Promise.all([
      plannerApi.listToday(),
      plannerApi.listWeek(),
    ]);
    setTasks(today.tasks);
    setWeekTasks(week.tasks);
  }, []);

  useEffect(() => {
    load().catch((e) => {
      const msg = e instanceof Error ? e.message : "Failed to load";
      queueMicrotask(() => setError(msg));
    });
  }, [load]);

  async function cycleStatus(task: PlannerTaskRecord) {
    const order = ["Pending", "In Progress", "Done"] as const;
    const next = order[(order.indexOf(task.status) + 1) % order.length];
    await setStatus(task, next);
  }

  async function setStatus(
    task: PlannerTaskRecord,
    next: PlannerTaskRecord["status"]
  ) {
    if (task.status === next) return;
    const prevStatus = task.status;
    setTasks((prev) =>
      prev.map((item) => (item._id === task._id ? { ...item, status: next } : item))
    );
    setWeekTasks((prev) =>
      prev.map((item) => (item._id === task._id ? { ...item, status: next } : item))
    );
    try {
      await plannerApi.update(task._id, { status: next });
      void load();
    } catch (err) {
      setTasks((prev) =>
        prev.map((item) =>
          item._id === task._id ? { ...item, status: prevStatus } : item
        )
      );
      setWeekTasks((prev) =>
        prev.map((item) =>
          item._id === task._id ? { ...item, status: prevStatus } : item
        )
      );
      setError(err instanceof Error ? err.message : "Could not update task");
    }
  }

  async function editTask(task: PlannerTaskRecord, title: string) {
    await plannerApi.update(task._id, { title });
    await load();
  }

  async function deleteTask(task: PlannerTaskRecord) {
    await plannerApi.delete(task._id);
    await load();
  }

  return {
    tasks,
    weekTasks,
    error,
    setError,
    load,
    cycleStatus,
    setStatus,
    editTask,
    deleteTask,
  };
}
