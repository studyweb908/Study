import { getSupabase } from "../config/database.js";

function toUser(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    name: row.name,
    email: row.email,
    password: row.password || undefined,
    googleId: row.google_id || undefined,
    avatar: row.avatar || "",
    bio: row.bio || "",
    preferences: row.preferences || {
      language: "en",
      theme: "dark",
      aiResponseLength: "balanced",
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const User = {
  async findById(id) {
    const { data, error } = await getSupabase()
      .from("users")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toUser(data);
  },

  async findByIds(ids) {
    if (!ids?.length) return [];
    const { data, error } = await getSupabase()
      .from("users")
      .select("id, name, email, avatar")
      .in("id", ids);
    if (error) throw new Error(error.message);
    return (data || []).map((r) => ({
      _id: r.id,
      id: r.id,
      name: r.name,
      email: r.email,
      avatar: r.avatar || "",
    }));
  },

  async findByEmail(email) {
    const norm = String(email || "").trim().toLowerCase();
    const { data, error } = await getSupabase()
      .from("users")
      .select("*")
      .eq("email", norm)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toUser(data);
  },

  async findByEmailOrGoogleId(email, googleId) {
    const byEmail = email ? await this.findByEmail(email) : null;
    if (byEmail) return byEmail;
    if (!googleId) return null;
    const { data, error } = await getSupabase()
      .from("users")
      .select("*")
      .eq("google_id", googleId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toUser(data);
  },

  async create({ name, email, password, googleId, avatar, bio, preferences }) {
    const { data, error } = await getSupabase()
      .from("users")
      .insert({
        name: String(name || "").trim(),
        email: String(email || "").trim().toLowerCase(),
        password: password || null,
        google_id: googleId || null,
        avatar: avatar || "",
        bio: bio || "",
        preferences: preferences || {
          language: "en",
          theme: "dark",
          aiResponseLength: "balanced",
        },
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return toUser(data);
  },

  async updateById(id, patch) {
    const row = {};
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.bio !== undefined) row.bio = patch.bio;
    if (patch.avatar !== undefined) row.avatar = patch.avatar;
    if (patch.googleId !== undefined) row.google_id = patch.googleId;
    if (patch.password !== undefined) row.password = patch.password;
    if (patch.preferences !== undefined) row.preferences = patch.preferences;
    const { data, error } = await getSupabase()
      .from("users")
      .update(row)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toUser(data);
  },
};
