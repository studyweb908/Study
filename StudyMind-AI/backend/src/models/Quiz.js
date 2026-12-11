import { getSupabase } from "../config/database.js";

function toQuiz(row) {
  if (!row) return null;
  return {
    _id: row.id,
    userId: row.user_id,
    noteId: row.note_id || undefined,
    title: row.title,
    difficulty: row.difficulty,
    questions: Array.isArray(row.questions) ? row.questions : [],
    attempts: Array.isArray(row.attempts) ? row.attempts : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const Quiz = {
  async findByUser(userId) {
    const { data, error } = await getSupabase()
      .from("quizzes")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map(toQuiz);
  },

  async findOneByIdAndUser(id, userId) {
    const { data, error } = await getSupabase()
      .from("quizzes")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toQuiz(data);
  },

  async create({ userId, noteId, title, difficulty = "Medium", questions = [], attempts = [] }) {
    const { data, error } = await getSupabase()
      .from("quizzes")
      .insert({
        user_id: userId,
        note_id: noteId || null,
        title,
        difficulty,
        questions,
        attempts,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return toQuiz(data);
  },

  async updateByIdAndUser(id, userId, patch) {
    const row = {};
    if (patch.title !== undefined) row.title = patch.title;
    if (patch.difficulty !== undefined) row.difficulty = patch.difficulty;
    if (patch.questions !== undefined) row.questions = patch.questions;
    if (patch.attempts !== undefined) row.attempts = patch.attempts;
    const { data, error } = await getSupabase()
      .from("quizzes")
      .update(row)
      .eq("id", id)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toQuiz(data);
  },
};
