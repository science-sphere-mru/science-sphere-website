"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/admin/session";
import { tabFor } from "@/lib/issueColour";
import type { Article, Hotspot } from "@/lib/issues";
import { ISSUES_TAG, builtInRows } from "@/lib/issuesData";
import { SUPABASE_URL } from "@/lib/supabase/config";
import { supabaseForRequest } from "@/lib/supabase/server";

export type IssueState = { ok: boolean; message: string };

const BUCKET = "issue-files";
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const STORAGE = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`;
/** Files the site may show: its own (/issues/...) or ones uploaded to this project's issue files. */
const ownFile = (url: string) => url.startsWith("/issues/") || (SUPABASE_URL !== "" && url.startsWith(STORAGE));

const refresh = (id?: string) => {
  updateTag(ISSUES_TAG);
  revalidatePath("/admin/issues");
  if (id) revalidatePath(`/admin/issues/${id}`);
};

/** Bring the built-in Issues 1 to 3 into the dashboard (only ones that aren't there yet). */
export async function importBuiltIn(): Promise<IssueState> {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const { data: existing } = await supabase.from("issues").select("id");
  const have = new Set((existing ?? []).map((r) => r.id));
  const rows = builtInRows().filter((r) => !have.has(r.id)).map((r) => ({ ...r, published: true }));
  if (!rows.length) return { ok: true, message: "Issues 1 to 3 are already here." };
  const { error } = await supabase.from("issues").insert(rows);
  if (error) {
    console.error("issues: import failed:", error.code, error.message);
    return { ok: false, message: "They couldn't be brought in. Has part 7 of the database setup been run?" };
  }
  refresh();
  return { ok: true, message: `Brought in ${rows.map((r) => `Issue #${r.number}`).join(", ")}. They're editable now, and the site looks the same.` };
}

/** Start the next issue as a draft and open it. */
export async function createIssue() {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const { data } = await supabase.from("issues").select("number").order("number", { ascending: false }).limit(1);
  const number = (data?.[0]?.number ?? 3) + 1;
  const { error } = await supabase.from("issues").insert({ id: String(number), number, colour: "#e6f9af", tab: tabFor("#e6f9af") });
  if (error) {
    console.error("issues: could not create:", error.code, error.message);
    return;
  }
  refresh();
  redirect(`/admin/issues/${number}`);
}

/** Step 1: the basics. */
export async function saveBasics(_: IssueState, form: FormData): Promise<IssueState> {
  await requireOwner();
  const id = text(form.get("id"), 4);
  const colour = text(form.get("colour"), 7).toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(colour)) return { ok: false, message: "Pick a colour." };
  let articles: Article[] = [];
  try {
    const raw = JSON.parse(String(form.get("articles") ?? "[]"));
    articles = (Array.isArray(raw) ? raw : [])
      .map((a) => ({ title: text(a?.title, 120), by: text(a?.by, 120), hook: text(a?.hook, 200), page: Number(a?.page) || undefined }))
      .filter((a) => a.title)
      .slice(0, 3);
  } catch {
    articles = [];
  }
  const supabase = await supabaseForRequest();
  const { data: before } = await supabase.from("issues").select("colour").eq("id", id).maybeSingle();
  const { error } = await supabase
    .from("issues")
    .update({
      season: text(form.get("season"), 40),
      colour,
      // a new colour gets a new folder tab; otherwise the tab stays exactly as it is
      ...(before?.colour?.toLowerCase() !== colour ? { tab: tabFor(colour) } : {}),
      summary: text(form.get("summary"), 1200),
      articles,
    })
    .eq("id", id);
  if (error) {
    console.error("issues: could not save basics:", error.code, error.message);
    return { ok: false, message: "It couldn't be saved. Try again." };
  }
  refresh(id);
  return { ok: true, message: "Saved." };
}

/** Where to upload one file, straight from the browser (files can be big; they skip the website). */
export async function uploadSlot(id: string, name: string): Promise<{ ok: true; url: string; token: string; path: string; publicUrl: string } | { ok: false; message: string }> {
  await requireOwner();
  if (!/^[0-9]{1,4}$/.test(id) || !/^[\w./-]{1,160}$/.test(name) || name.includes("..")) return { ok: false, message: "That file name can't be used." };
  const supabase = await supabaseForRequest();
  const path = `${id}/${name}`;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    console.error("issues: no upload link:", error?.message);
    return { ok: false, message: "The upload couldn't start. Try again." };
  }
  return { ok: true, url: data.signedUrl, token: data.token, path, publicUrl: supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
}

/** Checks every box on the pages before it's saved; returns the cleaned list or a problem. */
function cleanHotspots(raw: unknown, pageCount: number): Hotspot[] | string {
  if (!Array.isArray(raw) || raw.length > 2000) return "Too many boxes.";
  const out: Hotspot[] = [];
  for (const h of raw) {
    const page = Number(h?.page);
    const b = h?.box ?? {};
    const box = { x: Number(b.x), y: Number(b.y), w: Number(b.w), h: Number(b.h) };
    if (!Number.isInteger(page) || page < 1 || page > pageCount) return "A box is on a page that doesn't exist.";
    if (![box.x, box.y, box.w, box.h].every((v) => Number.isFinite(v) && v >= -1 && v <= 101) || box.w <= 0 || box.h <= 0) return `A box on page ${page} is the wrong size.`;
    const r = (v: number) => Math.round(v * 10) / 10;
    const clean = { x: r(box.x), y: r(box.y), w: r(box.w), h: r(box.h) };
    const label = text(h?.label, 200);
    if (h?.kind === "link") {
      const href = text(h?.href, 1000);
      if (!/^(https?:\/\/|\/|mailto:)/.test(href)) return `A link on page ${page} needs a full address (starting with https://).`;
      out.push({ kind: "link", page, href, label: label || `Open link: ${href.replace(/^https?:\/\//, "").split("/")[0]}`, box: clean });
    } else if (h?.kind === "page") {
      const to = Number(h?.to);
      if (!Number.isInteger(to) || to < 1 || to > pageCount) return `A page jump on page ${page} goes to a page that doesn't exist.`;
      out.push({ kind: "page", page, to, label: label || `Go to page ${to}`, box: clean });
    } else if (h?.kind === "video") {
      const src = text(h?.src, 1000);
      if (!ownFile(src)) return `The video on page ${page} needs its file uploaded.`;
      const poster = text(h?.poster, 1000);
      out.push({ kind: "video", page, src, ...(poster && ownFile(poster) ? { poster } : {}), label: label || "Video", box: clean });
    } else if (h?.kind === "audio") {
      const src = text(h?.src, 1000);
      if (!ownFile(src)) return `The sound on page ${page} needs its file uploaded.`;
      out.push({ kind: "audio", page, src, label: label || "Listen", box: clean, ...(h?.overlay ? { overlay: true } : {}) });
    } else return `A box on page ${page} has no type.`;
  }
  return out;
}

/** Step 2: new pages (from a PDF or images), with the links found in them. */
export async function savePages(id: string, pages: string[], cover: string, found: unknown): Promise<IssueState> {
  await requireOwner();
  if (!Array.isArray(pages) || !pages.length || pages.length > 200 || !pages.every((p) => typeof p === "string" && ownFile(p))) {
    return { ok: false, message: "The pages didn't all upload. Try again." };
  }
  const hotspots = cleanHotspots(found ?? [], pages.length);
  if (typeof hotspots === "string") return { ok: false, message: hotspots };
  const supabase = await supabaseForRequest();
  const { error } = await supabase
    .from("issues")
    .update({ pages, hotspots, cover_url: cover && ownFile(cover) ? cover : pages[0] })
    .eq("id", id);
  if (error) {
    console.error("issues: could not save pages:", error.code, error.message);
    return { ok: false, message: "The pages couldn't be saved. Try again." };
  }
  refresh(id);
  return { ok: true, message: `Saved ${pages.length} pages and ${hotspots.length} links.` };
}

/** Use a different cover image. */
export async function saveCover(id: string, cover: string): Promise<IssueState> {
  await requireOwner();
  if (!ownFile(cover)) return { ok: false, message: "The cover didn't upload. Try again." };
  const supabase = await supabaseForRequest();
  const { error } = await supabase.from("issues").update({ cover_url: cover }).eq("id", id);
  if (error) return { ok: false, message: "The cover couldn't be saved." };
  refresh(id);
  return { ok: true, message: "New cover saved." };
}

/** Step 3: every box on every page. */
export async function saveHotspots(id: string, list: unknown): Promise<IssueState> {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const { data } = await supabase.from("issues").select("pages").eq("id", id).maybeSingle();
  if (!data) return { ok: false, message: "That issue couldn't be found." };
  const hotspots = cleanHotspots(list, (data.pages as string[]).length);
  if (typeof hotspots === "string") return { ok: false, message: hotspots };
  const { error } = await supabase.from("issues").update({ hotspots }).eq("id", id);
  if (error) {
    console.error("issues: could not save boxes:", error.code, error.message);
    return { ok: false, message: "The boxes couldn't be saved. Try again." };
  }
  refresh(id);
  return { ok: true, message: `Saved ${hotspots.length} links, jumps, videos and sounds.` };
}

export async function setPublished(id: string, published: boolean): Promise<IssueState> {
  await requireOwner();
  const supabase = await supabaseForRequest();
  if (published) {
    const { data } = await supabase.from("issues").select("pages, season").eq("id", id).maybeSingle();
    if (!data || !(data.pages as string[]).length) return { ok: false, message: "Add the pages before publishing." };
    if (!data.season) return { ok: false, message: "Add the season before publishing." };
  }
  const { error } = await supabase.from("issues").update({ published }).eq("id", id);
  if (error) return { ok: false, message: "That couldn't be changed. Try again." };
  refresh(id);
  revalidatePath(`/issues/${id}`);
  return { ok: true, message: published ? "Published. It's on the site now." : "Unpublished. It's off the site (still here as a draft)." };
}

/** Remove a draft for good (its files stay, so Undo in the Change log can bring it back). */
export async function removeIssue(id: string): Promise<IssueState> {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const { error } = await supabase.from("issues").delete().eq("id", id).eq("published", false);
  if (error) return { ok: false, message: "It couldn't be removed." };
  refresh();
  return { ok: true, message: `Issue #${id} removed.` };
}
