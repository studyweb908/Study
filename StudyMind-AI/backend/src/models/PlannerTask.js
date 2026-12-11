import { getSupabase } from "../config/database.js";

function toTask(row) {
  if (!row) return null;
  return {
    _id: row.id,
    userId: row.user_id,
    title: row.title,
    status: row.status,
    scheduledTime: row.scheduled_time,
    dueDate: row.due_date,
    reminderSent: Boolean(row.reminder_sent),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const PlannerTask = {
  async findByUserInRange(userId, startDate, endDate) {
    const { data, error } = await getSupabase()
      .from("planner_tasks")
      .select("*")
      .eq("user_id", userId)
      .gte("due_date", startDate.toISOString())
      .lte("due_date", endDate.toISOString())
      .order("due_date", { ascending: true })
      .order("scheduled_time", { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map(toTask);
  },

  async insertMany(tasks) {
    const rows = tasks.map((t) => ({
      user_id: t.userId,
      title: t.title,
      status: t.status || "Pending",
      scheduled_time: t.scheduledTime || "09:00 AM",
      due_date: (t.dueDate instanceof Date ? t.dueDate : new Date(t.dueDate || Date.now())).toISOString(),
      reminder_sent: Boolean(t.reminderSent),
    }));
    const { data, error } = await getSupabase()
      .from("planner_tasks")
      .insert(rows)
      .select("*");
    if (error) throw new Error(error.message);
    return (data || []).map(toTask);
  },

  async create(task) {
    const [created] = await this.insertMany([task]);
    return created;
  },

  async updateByIdAndUser(id, userId, patch) {
    const row = {};
    if (patch.title !== undefined) row.title = patch.title;
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.scheduledTime !== undefined) row.scheduled_time = patch.scheduledTime;
    if (patch.dueDate !== undefined) {
      row.due_date =
        patch.dueDate instanceof Date ? patch.dueDate.toISOString() : patch.dueDate;
    }
    if (patch.reminderSent !== undefined) row.reminder_sent = Boolean(patch.reminderSent);
    const { data, error } = await getSupabase()
      .from("planner_tasks")
      .update(row)
      .eq("id", id)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toTask(data);
  },

  async markReminderSent(id) {
    const { error } = await getSupabase()
      .from("planner_tasks")
      .update({ reminder_sent: true })
      .eq("id", id);
    if (error) throw new Error(error.message);
  },

  async deleteBefore(userId, beforeDate) {
    const { error } = await getSupabase()
      .from("planner_tasks")
      .delete()
      .eq("user_id", userId)
      .lt("due_date", beforeDate.toISOString());
    if (error) throw new Error(error.message);
  },

  async deleteByIdAndUser(id, userId) {
    const { error } = await getSupabase()
      .from("planner_tasks")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
  },

  async findPendingReminders(startDate, endDate, limit = 200) {
    const { data, error } = await getSupabase()
      .from("planner_tasks")
      .select("*")
      .in("status", ["Pending", "In Progress"])
      .eq("reminder_sent", false)
      .gte("due_date", startDate.toISOString())
      .lte("due_date", endDate.toISOString())
      .limit(limit);
    if (error) throw new Error(error.message);
    return (data || []).map(toTask);
  },
};
