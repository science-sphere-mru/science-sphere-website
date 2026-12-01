"use server";

import { updateTag } from "next/cache";
import { requireOwner } from "@/lib/admin/session";
import { type CardKind, autoTopLine, fromCalgary, morningAfter } from "@/lib/landingCard";
import { LANDING_CARD_TAG } from "@/lib/landingCardData";
import { supabaseForRequest } from "@/lib/supabase/server";

export type SaveState = { ok: boolean; message: string; id: string };

const KINDS: CardKind[] = ["pitch_meeting", "event", "announcement"];
const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max);
/** a button link: a page on this site ("/pitch") or a full https:// address */
const linkOk = (url: string) => url === "" || url.startsWith("/") || /^https:\/\/[^\s]+$/.test(url);

export async function saveCard(_: SaveState, form: FormData): Promise<SaveState> {
  await requireOwner();
  const id = text(form, "id", 40);
  const fail = (message: string): SaveState => ({ ok: false, message, id });

  const kind = text(form, "kind", 20) as CardKind;
  if (!KINDS.includes(kind)) return fail("Pick what kind of card it is.");
  const title = text(form, "title", 80);
  if (!title) return fail("Give the card a title.");

  const date = text(form, "date", 10);
  const startTime = text(form, "startTime", 5);
  const endTime = text(form, "endTime", 5);
  const startsAt = date && startTime ? fromCalgary(date, startTime) : null;
  const endsAt = date && endTime ? fromCalgary(date, endTime) : null;
  if (kind !== "announcement" && !startsAt) return fail("Add the date and start time.");
  if (endsAt && startsAt && endsAt < startsAt) return fail("The end time is before the start time.");

  const buttons = [1, 2].map((n) => ({ label: text(form, `b${n}label`, 40), url: text(form, `b${n}url`, 300) }));
  for (const b of buttons) {
    if (!linkOk(b.url)) return fail(`"${b.url}" isn't a link the site can use. Use a full address starting with https://, or a page like /pitch.`);
    if (b.url && !b.label) return fail("A button has a link but no words on it.");
  }

  const showFromDate = text(form, "showFromDate", 10);
  const showFrom = showFromDate ? fromCalgary(showFromDate, text(form, "showFromTime", 5) || "00:00") : new Date().toISOString();
  const untilDate = text(form, "showUntilDate", 10);
  let showUntil = untilDate ? fromCalgary(untilDate, text(form, "showUntilTime", 5) || "07:00") : null;
  if (!untilDate && (endsAt || startsAt)) showUntil = morningAfter((endsAt ?? startsAt)!);
  if (!showFrom) return fail("The \"show from\" date doesn't look right.");
  if (showUntil && showUntil <= showFrom) return fail("It would stop showing before it starts. Check the dates at the bottom.");

  const row = {
    kind,
    title,
    top_line: text(form, "topLine", 80) || autoTopLine(kind, startsAt),
    starts_at: startsAt,
    ends_at: endsAt,
    location: text(form, "location", 120),
    blurb: text(form, "blurb", 300),
    countdown: form.get("countdown") === "on" && Boolean(startsAt),
    button1_label: buttons[0].label,
    button1_url: buttons[0].url,
    button2_label: buttons[1].label,
    button2_url: buttons[1].url,
    show_from: showFrom,
    show_until: showUntil,
    status: form.get("publish") === "live" ? "live" : "draft",
  };

  const supabase = await supabaseForRequest();
  const result = id
    ? await supabase.from("landing_cards").update(row).eq("id", id).select("id").single()
    : await supabase.from("landing_cards").insert(row).select("id").single();
  if (result.error || !result.data) {
    console.error("landing card: could not save:", result.error?.code, result.error?.message);
    return fail("It couldn't be saved. Try again, and if it keeps happening, tell Qanita.");
  }
  updateTag(LANDING_CARD_TAG);
  return {
    ok: true,
    id: result.data.id,
    message: row.status === "live" ? "Saved and live on the site." : "Saved as a draft. It isn't on the site.",
  };
}

/** Take a card off the site for good. */
export async function removeCard(id: string) {
  await requireOwner();
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  const supabase = await supabaseForRequest();
  const { error } = await supabase.from("landing_cards").delete().eq("id", id);
  if (error) console.error("landing card: could not remove:", error.code, error.message);
  updateTag(LANDING_CARD_TAG);
}
