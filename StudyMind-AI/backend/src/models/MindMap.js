import { getSupabase } from "../config/database.js";

function toMindMap(row) {
  if (!row) return null;
  return {
    _id: row.id,
    userId: row.user_id,
    noteId: row.note_id || undefined,
    title: row.title,
    nodes: Array.isArray(row.nodes) ? row.nodes : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const MindMap = {
  async findByUser(userId) {
    const { data, error } = await getSupabase()
      .from("mind_maps")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(toMindMap);
  },

  async findOneByIdAndUser(id, userId) {
    const { data, error } = await getSupabase()
      .from("mind_maps")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toMindMap(data);
  },

  async create({ userId, noteId, title, nodes = [] }) {
    const { data, error } = await getSupabase()
      .from("mind_maps")
      .insert({
        user_id: userId,
        note_id: noteId || null,
        title,
        nodes,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return toMindMap(data);
  },

  async updateByIdAndUser(id, userId, patch) {
    const row = {};
    if (patch.title !== undefined) row.title = patch.title;
    if (patch.nodes !== undefined) row.nodes = patch.nodes;
    const { data, error } = await getSupabase()
      .from("mind_maps")
      .update(row)
      .eq("id", id)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toMindMap(data);
  },

  async deleteByIdAndUser(id, userId) {
    const { data, error } = await getSupabase()
      .from("mind_maps")
      .delete()
      .eq("id", id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return Boolean(data);
  },
};
