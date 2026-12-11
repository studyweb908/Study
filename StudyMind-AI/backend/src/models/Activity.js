import { getSupabase } from "../config/database.js";

function toActivity(row) {
  if (!row) return null;
  return {
    _id: row.id,
    userId: row.user_id,
    action: row.action,
    subject: row.subject,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const Activity = {
  async findByUser(userId, limit = 50) {
    const { data, error } = await getSupabase()
      .from("activities")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return (data || []).map(toActivity);
  },

  async create({ userId, action, subject }) {
    const { data, error } = await getSupabase()
      .from("activities")
      .insert({
        user_id: userId,
        action,
        subject,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return toActivity(data);
  },

  async deleteByUser(userId) {
    const { error } = await getSupabase()
      .from("activities")
      .delete()
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
  },
};

export async function logActivity(userId, action, subject) {
  await Activity.create({ userId, action, subject });
}
