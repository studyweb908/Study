import { getSupabase } from "../config/database.js";

function toFlashcardSet(row) {
  if (!row) return null;
  return {
    _id: row.id,
    userId: row.user_id,
    noteId: row.note_id || undefined,
    name: row.name,
    cards: Array.isArray(row.cards) ? row.cards : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const FlashcardSet = {
  async findByUser(userId) {
    const { data, error } = await getSupabase()
      .from("flashcard_sets")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(toFlashcardSet);
  },

  async findOneByIdAndUser(id, userId) {
    const { data, error } = await getSupabase()
      .from("flashcard_sets")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toFlashcardSet(data);
  },

  async create({ userId, noteId, name, cards = [] }) {
    const { data, error } = await getSupabase()
      .from("flashcard_sets")
      .insert({
        user_id: userId,
        note_id: noteId || null,
        name,
        cards,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return toFlashcardSet(data);
  },
};
