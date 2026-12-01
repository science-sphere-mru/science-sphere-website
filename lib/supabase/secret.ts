import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";

/**
 * Supabase with the secret key: it skips the database rules, so it is only
 * used on the server for a few jobs that need it (checking the sign-in list
 * before sending a code, creating a sign-in account). Never send its results
 * to the browser unchecked.
 */
export function supabaseSecret() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !key) return null;
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
