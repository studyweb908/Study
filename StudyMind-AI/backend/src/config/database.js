import { createClient } from "@supabase/supabase-js";

let client = null;

export function isSupabaseConfigured() {
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function getSupabase() {
  if (client) return client;
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    const err = new Error(
      "Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
    err.status = 503;
    err.code = "SUPABASE_NOT_CONFIGURED";
    throw err;
  }
  client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return client;
}

export async function connectDB() {
  if (!isSupabaseConfigured()) {
    console.warn(
      "[StudyMind AI] SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set — database calls will wait until configured."
    );
    return false;
  }
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("users").select("id").limit(1);
    if (error) {
      console.warn("[StudyMind AI] Supabase check warning:", error.message);
      return false;
    }
    console.log("Connected to Supabase");
    return true;
  } catch (err) {
    console.warn(
      "[StudyMind AI] Supabase connection failed:",
      err instanceof Error ? err.message : String(err)
    );
    return false;
  }
}
