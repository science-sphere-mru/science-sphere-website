import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { supabaseReady } from "@/lib/supabase/config";
import { supabaseForRequest } from "@/lib/supabase/server";

export type Owner = { email: string; name: string };
/** An editor who can sign in to change their own Team card, and nothing else. */
export type Editor = { email: string; name: string; memberId: string };
export type Viewer = ({ kind: "owner" } & Owner) | ({ kind: "member" } & Editor);

/**
 * Who is signed in: an owner (on the owners list), an editor whose email is on
 * their Team card, or nobody. The sign-in is checked cryptographically
 * (getClaims), then the lists are read with their own rights, so the database
 * rules confirm it too.
 */
export async function getViewer(): Promise<Viewer | null> {
  await connection(); // always checked when someone visits, never decided ahead of time
  if (!supabaseReady) return null;
  const supabase = await supabaseForRequest();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email.toLowerCase() : "";
  if (!email) return null;
  const { data: owner } = await supabase.from("admins").select("email, name").eq("email", email).maybeSingle();
  if (owner) return { kind: "owner", email: owner.email, name: owner.name || owner.email };
  const { data: card } = await supabase.from("team_members").select("id, name").eq("email", email).maybeSingle();
  if (card) return { kind: "member", email, name: card.name, memberId: card.id };
  return null;
}

export async function getOwner(): Promise<Owner | null> {
  const viewer = await getViewer();
  return viewer?.kind === "owner" ? { email: viewer.email, name: viewer.name } : null;
}

/** For every owners' page and action: the owner, an editor sent to their own card, or the sign-in page. */
export async function requireOwner(): Promise<Owner> {
  const viewer = await getViewer();
  if (viewer?.kind === "owner") return { email: viewer.email, name: viewer.name };
  if (viewer?.kind === "member") redirect("/admin/my-card");
  redirect("/admin/login");
}

/** For the My card page and its actions: the signed-in editor (owners go to the Team list). */
export async function requireMember(): Promise<Editor> {
  const viewer = await getViewer();
  if (viewer?.kind === "member") return { email: viewer.email, name: viewer.name, memberId: viewer.memberId };
  if (viewer?.kind === "owner") redirect("/admin/team");
  redirect("/admin/login");
}
