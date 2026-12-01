"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/admin/session";
import { supabaseSecret } from "@/lib/supabase/secret";
import { supabaseForRequest } from "@/lib/supabase/server";

export type PeopleState = { ok: boolean; message: string };

const looksLikeEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/** Add an owner. They can sign in at /admin with this email right away. */
export async function addOwner(_: PeopleState, form: FormData): Promise<PeopleState> {
  const me = await requireOwner();
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  if (!name) return { ok: false, message: "Add their name." };
  if (!looksLikeEmail(email)) return { ok: false, message: "That doesn't look like an email address." };

  const supabase = await supabaseForRequest();
  const { error } = await supabase.from("admins").insert({ email, name, added_by: me.email });
  if (error) {
    if (error.code === "23505") return { ok: false, message: `${email} is already on the list.` };
    console.error("people: could not add:", error.code, error.message);
    return { ok: false, message: "They couldn't be added. Try again." };
  }
  revalidatePath("/admin/people");
  return { ok: true, message: `Added. Tell ${name.split(" ")[0]} to sign in at sciencesphere.ca/admin with ${email}.` };
}

/** Remove an owner: off the list (which ends their access at once) and their sign-in deleted. */
export async function removeOwner(email: string): Promise<PeopleState> {
  const me = await requireOwner();
  if (email === me.email) return { ok: false, message: "You can't remove yourself. Ask another owner." };
  const supabase = await supabaseForRequest();
  const { data, error } = await supabase.from("admins").delete().eq("email", email).select("email");
  if (error || !data?.length) {
    // the database refuses to remove the protected magazine account
    return { ok: false, message: "That person can't be removed." };
  }
  // also delete their sign-in account, so any open session can't be renewed
  const secret = supabaseSecret();
  if (secret) {
    const { data: users } = await secret.auth.admin.listUsers({ perPage: 1000 });
    const user = users?.users.find((u) => u.email?.toLowerCase() === email);
    if (user) await secret.auth.admin.deleteUser(user.id);
  }
  revalidatePath("/admin/people");
  return { ok: true, message: `${email} was removed and can no longer get in.` };
}

export async function renameOwner(email: string, name: string): Promise<PeopleState> {
  await requireOwner();
  const clean = name.trim().slice(0, 80);
  if (!clean) return { ok: false, message: "A name can't be empty." };
  const supabase = await supabaseForRequest();
  const { error } = await supabase.from("admins").update({ name: clean }).eq("email", email);
  if (error) return { ok: false, message: "The name couldn't be changed." };
  revalidatePath("/admin/people");
  return { ok: true, message: "Name changed." };
}
