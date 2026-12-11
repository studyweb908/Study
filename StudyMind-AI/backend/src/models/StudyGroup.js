import crypto from "crypto";
import { getSupabase } from "../config/database.js";

function toGroup(row) {
  if (!row) return null;
  return {
    _id: row.id,
    name: row.name,
    description: row.description || "",
    inviteCode: row.invite_code,
    createdBy: row.created_by,
    memberRoles: Array.isArray(row.member_roles) ? row.member_roles : [],
    messages: Array.isArray(row.messages) ? row.messages : [],
    announcements: Array.isArray(row.announcements) ? row.announcements : [],
    files: Array.isArray(row.files) ? row.files : [],
    tasks: Array.isArray(row.tasks) ? row.tasks : [],
    plannerItems: Array.isArray(row.planner_items) ? row.planner_items : [],
    quizScores: Array.isArray(row.quiz_scores) ? row.quiz_scores : [],
    activities: Array.isArray(row.activities) ? row.activities : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const StudyGroup = {
  async findByMember(userId) {
    const { data, error } = await getSupabase()
      .from("study_groups")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data || [])
      .map(toGroup)
      .filter((g) => g.memberRoles.some((m) => String(m.userId) === String(userId)));
  },

  async findById(id) {
    const { data, error } = await getSupabase()
      .from("study_groups")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toGroup(data);
  },

  async findByInviteCode(code) {
    const { data, error } = await getSupabase()
      .from("study_groups")
      .select("*")
      .eq("invite_code", String(code || "").trim().toUpperCase())
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toGroup(data);
  },

  async create({
    name,
    description = "",
    createdBy,
    memberRoles = [],
    messages = [],
    activities = [],
  }) {
    const inviteCode = crypto.randomBytes(4).toString("hex").toUpperCase();
    const { data, error } = await getSupabase()
      .from("study_groups")
      .insert({
        name,
        description,
        invite_code: inviteCode,
        created_by: createdBy,
        member_roles: memberRoles,
        messages,
        announcements: [],
        files: [],
        tasks: [],
        planner_items: [],
        quiz_scores: [],
        activities,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return toGroup(data);
  },

  async updateById(id, patch) {
    const row = {};
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.description !== undefined) row.description = patch.description;
    if (patch.inviteCode !== undefined) row.invite_code = patch.inviteCode;
    if (patch.memberRoles !== undefined) row.member_roles = patch.memberRoles;
    if (patch.messages !== undefined) row.messages = patch.messages;
    if (patch.announcements !== undefined) row.announcements = patch.announcements;
    if (patch.files !== undefined) row.files = patch.files;
    if (patch.tasks !== undefined) row.tasks = patch.tasks;
    if (patch.plannerItems !== undefined) row.planner_items = patch.plannerItems;
    if (patch.quizScores !== undefined) row.quiz_scores = patch.quizScores;
    if (patch.activities !== undefined) row.activities = patch.activities;
    const { data, error } = await getSupabase()
      .from("study_groups")
      .update(row)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return toGroup(data);
  },

  async deleteById(id) {
    const { error } = await getSupabase().from("study_groups").delete().eq("id", id);
    if (error) throw new Error(error.message);
  },
};
