"use server";

import { redirect } from "next/navigation";
import { supabaseReady } from "@/lib/supabase/config";
import { supabaseSecret } from "@/lib/supabase/secret";
import { supabaseForRequest } from "@/lib/supabase/server";

export type SignInState = { step: "email" | "code"; email: string; message: string; error: boolean };

const SENT = "If that email is on the team list, a sign-in code is on its way. It can take a minute, and check your junk folder.";
const NOT_READY = "The dashboard isn't connected yet.";
const MAX_WRONG = 5;
const WINDOW_MINUTES = 15;

const cleanEmail = (v: FormDataEntryValue | null) => String(v ?? "").trim().toLowerCase().slice(0, 200);
const looksLikeEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Step 1: send a code. Only emails on the owners list get one, but the page
 * says the same thing either way (and takes about as long), so nobody can use
 * it to find out who is on the list.
 */
async function sendCode(form: FormData): Promise<SignInState> {
  const email = cleanEmail(form.get("email"));
  if (!looksLikeEmail(email)) return { step: "email", email, message: "That doesn't look like an email address.", error: true };
  const secret = supabaseSecret();
  if (!supabaseReady || !secret) return { step: "email", email, message: NOT_READY, error: true };

  const started = Date.now();
  // What went wrong is written to the site's logs (Vercel → Logs), never shown on the page.
  // owners, and editors whose email is on their Team card, can sign in
  const [{ data: owner, error: listError }, { data: editor }] = await Promise.all([
    secret.from("admins").select("email").eq("email", email).maybeSingle(),
    secret.from("team_members").select("id").eq("email", email).maybeSingle(),
  ]);
  const listed = owner ?? editor;
  if (listError) console.error("sign-in: could not read the owners list (check SUPABASE_SECRET_KEY):", listError.code, listError.message);
  else if (!listed) console.info("sign-in: an email that isn't on the owners list or a Team card asked for a code");
  if (listed) {
    // make sure they have a sign-in account (no password); "already exists" is fine
    const { error: createError } = await secret.auth.admin.createUser({ email, email_confirm: true });
    if (createError && createError.code !== "email_exists") {
      console.error("sign-in: could not create the sign-in account:", createError.status, createError.code, createError.message);
    }
    const supabase = await supabaseForRequest();
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (error) console.error("sign-in: Supabase could not send the code:", error.status, error.code, error.message);
    else console.info("sign-in: Supabase accepted the request and is sending the code");
  }
  // even out the timing, so a listed email doesn't answer noticeably slower
  await pause(Math.max(0, 1200 - (Date.now() - started)) + Math.random() * 300);
  return { step: "code", email, message: SENT, error: false };
}

/** Step 2: check the code. Too many wrong codes for one email locks it for a while. */
async function verifyCode(form: FormData): Promise<SignInState> {
  const email = cleanEmail(form.get("email"));
  const code = String(form.get("code") ?? "").replace(/\s+/g, "");
  const secret = supabaseSecret();
  if (!supabaseReady || !secret) return { step: "email", email, message: NOT_READY, error: true };
  if (!looksLikeEmail(email)) return { step: "email", email: "", message: "Start again with your email.", error: true };
  if (!/^\d{6,10}$/.test(code)) return { step: "code", email, message: "The code is the numbers in the email.", error: true };

  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
  const { count } = await secret.from("sign_in_attempts").select("id", { count: "exact", head: true }).eq("email", email).gte("at", since);
  if ((count ?? 0) >= MAX_WRONG) {
    return { step: "code", email, message: `Too many wrong codes. Wait ${WINDOW_MINUTES} minutes, then ask for a new one.`, error: true };
  }

  const supabase = await supabaseForRequest();
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
  if (error) {
    await secret.from("sign_in_attempts").insert({ email });
    return { step: "code", email, message: "That code didn't work. Check it, or ask for a new one.", error: true };
  }

  // signed in: owners go to the dashboard, editors to their own card, anyone else back out
  const [{ data: owner }, { data: editor }] = await Promise.all([
    supabase.from("admins").select("email").eq("email", email).maybeSingle(),
    supabase.from("team_members").select("id").eq("email", email).maybeSingle(),
  ]);
  if (!owner && !editor) {
    await supabase.auth.signOut();
    return { step: "email", email: "", message: "That code didn't work. Check it, or ask for a new one.", error: true };
  }
  await secret.from("sign_in_attempts").delete().eq("email", email);
  redirect(owner ? "/admin" : "/admin/my-card");
}

/** The sign-in form: which step it's on comes with the form. */
export async function signIn(_: SignInState, form: FormData): Promise<SignInState> {
  return form.get("step") === "code" ? verifyCode(form) : sendCode(form);
}

export async function signOut() {
  if (supabaseReady) {
    const supabase = await supabaseForRequest();
    await supabase.auth.signOut();
  }
  redirect("/admin/login");
}
