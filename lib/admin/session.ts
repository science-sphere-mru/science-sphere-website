import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { supabaseReady } from "@/lib/supabase/config";
import { supabaseForRequest } from "@/lib/supabase/server";

export type Owner = { email: string; name: string };

/**
 * Who is signed in, if they're on the owners list. The sign-in is checked
 * cryptographically (getClaims), then the list is read with their own rights,
 * so the database rules confirm it too.
 */
export async function getOwner(): Promise<Owner | null> {
  await connection(); // always checked when someone visits, never decided ahead of time
  if (!supabaseReady) return null;
  const supabase = await supabaseForRequest();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email.toLowerCase() : "";
  if (!email) return null;
  const { data: row } = await supabase.from("admins").select("email, name").eq("email", email).maybeSingle();
  return row ? { email: row.email, name: row.name || row.email } : null;
}

/** For every dashboard page and action: the owner, or off to the sign-in page. */
export async function requireOwner(): Promise<Owner> {
  const owner = await getOwner();
  if (!owner) redirect("/admin/login");
  return owner;
}
