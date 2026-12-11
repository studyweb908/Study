import { getSupabase } from "../config/database.js";

function toNote(row) {
  if (!row) return null;
  return {
    _id: row.id,
    userId: row.user_id,
    title: row.title,
    fileType: row.file_type,
    fileUrl: row.file_url,
    pageCount: row.page_count ?? 0,
    extractedText: row.extracted_text ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const Note = {
  async findByUser(userId, limit) {
    let q = getSupabase()
      .from("notes")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (limit) q = q.limit(limit);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data || []).map(toNote);
  },

  async findOneByIdAndUser(id, userId) {
    const { data, error } = await getSupabase()
      .from("notes")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toNote(data);
  },

  async create({ userId, title, fileType, fileUrl, pageCount, extractedText }) {
    const { data, error } = await getSupabase()
      .from("notes")
      .insert({
        user_id: userId,
        title,
        file_type: fileType,
        file_url: fileUrl,
        page_count: pageCount ?? 0,
        extracted_text: extractedText ?? "",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return toNote(data);
  },

  async deleteByIdAndUser(id, userId) {
    const { data, error } = await getSupabase()
      .from("notes")
      .delete()
      .eq("id", id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return Boolean(data);
  },
};
