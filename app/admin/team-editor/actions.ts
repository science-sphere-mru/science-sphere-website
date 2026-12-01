"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer, requireOwner } from "@/lib/admin/session";
import { TEAM_TAG } from "@/lib/teamData";
import { SUPABASE_URL } from "@/lib/supabase/config";
import { supabaseForRequest } from "@/lib/supabase/server";

export type CardState = { ok: boolean; message: string };

const BUCKET = "team-photos";
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const list = (raw: FormDataEntryValue | null, maxItems: number, maxLen: number) => {
  try {
    const v = JSON.parse(String(raw ?? "[]"));
    return Array.isArray(v) ? v.map((x) => text(x, maxLen)).filter(Boolean).slice(0, maxItems) : [];
  } catch {
    return [];
  }
};

/** Who may change this card: an owner (any card) or the editor it belongs to. */
async function mayEdit(id: string) {
  const viewer = await getViewer();
  if (!viewer) redirect("/admin/login");
  if (viewer.kind === "member" && viewer.memberId !== id) return null;
  return viewer;
}

const refresh = (id: string) => {
  updateTag(TEAM_TAG);
  revalidatePath("/admin/team");
  revalidatePath(`/admin/team/${id}`);
  revalidatePath("/admin/my-card");
};

/** Save a card's words (and, for owners, its sign-in email and whether it's shown). */
export async function saveCard(_: CardState, form: FormData): Promise<CardState> {
  const id = text(form.get("id"), 40);
  const viewer = await mayEdit(id);
  if (!viewer) return { ok: false, message: "You can only change your own card." };

  const name = text(form.get("name"), 80);
  if (!name) return { ok: false, message: "Add a name." };
  let bio: [string, string][] = [];
  try {
    const raw = JSON.parse(String(form.get("bio") ?? "[]"));
    if (Array.isArray(raw)) {
      bio = raw
        .map((r) => [text(r?.[0], 30).toUpperCase(), text(r?.[1], 120)] as [string, string])
        .filter(([l, v]) => l && v)
        .slice(0, 8);
    }
  } catch {
    bio = [];
  }
  const row: Record<string, unknown> = {
    name,
    role_line: text(form.get("role"), 80),
    expertise: list(form.get("expertise"), 8, 40),
    degree: list(form.get("degree"), 4, 80),
    bio,
  };
  if (viewer.kind === "owner") {
    const email = text(form.get("email"), 200).toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "The sign-in email doesn't look right." };
    row.email = email || null;
    row.visible = form.get("visible") === "on";
  }

  const supabase = await supabaseForRequest();
  const { error } = await supabase.from("team_members").update(row).eq("id", id);
  if (error) {
    if (error.code === "23505") return { ok: false, message: "That sign-in email is already on another card." };
    console.error("team: could not save:", error.code, error.message);
    return { ok: false, message: "It couldn't be saved. Try again." };
  }
  refresh(id);
  return { ok: true, message: "Saved. The Team page shows it now." };
}

/** Upload a new photo pair (colour for the Team page, black and white for the ID card). */
export async function savePhotos(form: FormData): Promise<CardState> {
  const id = text(form.get("id"), 40);
  const viewer = await mayEdit(id);
  if (!viewer) return { ok: false, message: "You can only change your own card." };
  const bust = form.get("bust");
  const card = form.get("card");
  const aspect = Number(form.get("aspect"));
  for (const f of [bust, card]) {
    if (!(f instanceof File) || !["image/webp", "image/png"].includes(f.type) || f.size > 2 * 1024 * 1024) {
      return { ok: false, message: "The photo couldn't be prepared. Try again, or try another photo." };
    }
  }
  const supabase = await supabaseForRequest();
  const { data: before } = await supabase.from("team_members").select("photo_url, card_photo_url").eq("id", id).maybeSingle();

  const stamp = Date.now();
  const ext = (f: File) => (f.type === "image/png" ? "png" : "webp");
  const paths = { bust: `${id}/${stamp}-bust.${ext(bust as File)}`, card: `${id}/${stamp}-card.${ext(card as File)}` };
  for (const [key, file] of [["bust", bust], ["card", card]] as const) {
    const { error } = await supabase.storage.from(BUCKET).upload(paths[key], file as File, { contentType: (file as File).type, cacheControl: "31536000", upsert: false });
    if (error) {
      console.error("team: could not upload a photo:", error.message);
      return { ok: false, message: "The photo couldn't be uploaded. Try again." };
    }
  }
  const url = (p: string) => supabase.storage.from(BUCKET).getPublicUrl(p).data.publicUrl;
  const { error } = await supabase
    .from("team_members")
    .update({ photo_url: url(paths.bust), card_photo_url: url(paths.card), face_aspect: Number.isFinite(aspect) ? aspect : 1.092, face_scale: 1 })
    .eq("id", id);
  if (error) {
    console.error("team: could not save the photo:", error.code, error.message);
    return { ok: false, message: "The photo was uploaded but couldn't be saved on the card. Try again." };
  }
  // tidy up: remove the card's previous photos if they were uploaded here
  const prefix = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`;
  const old = [before?.photo_url, before?.card_photo_url].filter((u): u is string => !!u && u.startsWith(prefix)).map((u) => u.slice(prefix.length));
  if (old.length) await supabase.storage.from(BUCKET).remove(old);
  refresh(id);
  return { ok: true, message: "New photo saved. The Team page and ID card show it now." };
}

// ---------- owners only ----------

const slug = (name: string) =>
  name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30) || "editor";
const digits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
const serialChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const serial = () => "SS" + Array.from({ length: 11 }, () => serialChars[Math.floor(Math.random() * serialChars.length)]).join("");

/** Start a new, hidden card and open it. */
export async function addMember(form: FormData) {
  await requireOwner();
  const name = text(form.get("name"), 80) || "New editor";
  const supabase = await supabaseForRequest();
  const { data: existing } = await supabase.from("team_members").select("id, id_number, position");
  const ids = new Set((existing ?? []).map((r) => r.id));
  let id = slug(name);
  for (let i = 2; ids.has(id); i++) id = `${slug(name)}-${i}`;
  const numbers = new Set((existing ?? []).map((r) => r.id_number));
  let idNumber = digits(6);
  while (numbers.has(idNumber) || idNumber.startsWith("0")) idNumber = digits(6);
  const position = Math.max(0, ...(existing ?? []).map((r) => r.position)) + 1;
  const { error } = await supabase.from("team_members").insert({ id, name, id_number: idNumber, serial: serial(), position, visible: false });
  if (error) {
    console.error("team: could not add:", error.code, error.message);
    return;
  }
  refresh(id);
  redirect(`/admin/team/${id}`);
}

/** Move a card one place up or down the Team page. */
export async function moveMember(id: string, direction: -1 | 1) {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const { data } = await supabase.from("team_members").select("id, position").order("position");
  const rows = data ?? [];
  const i = rows.findIndex((r) => r.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= rows.length) return;
  [rows[i], rows[j]] = [rows[j], rows[i]];
  // number them 1, 2, 3... in the new order
  for (const [n, r] of rows.entries()) {
    if (r.position !== n + 1) await supabase.from("team_members").update({ position: n + 1 }).eq("id", r.id);
  }
  refresh(id);
}

export async function setVisible(id: string, visible: boolean) {
  await requireOwner();
  const supabase = await supabaseForRequest();
  await supabase.from("team_members").update({ visible }).eq("id", id);
  refresh(id);
}

/** Remove a card for good, with its uploaded photos. */
export async function removeMember(id: string) {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const { data: files } = await supabase.storage.from(BUCKET).list(id);
  if (files?.length) await supabase.storage.from(BUCKET).remove(files.map((f) => `${id}/${f.name}`));
  await supabase.from("team_members").delete().eq("id", id);
  refresh(id);
}
