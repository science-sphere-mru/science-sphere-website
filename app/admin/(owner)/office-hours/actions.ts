"use server";

import { updateTag } from "next/cache";
import { requireOwner } from "@/lib/admin/session";
import { DAY_NAMES, type Slot, formatTime } from "@/lib/officeHours";
import { OFFICE_TAG } from "@/lib/officeHoursData";
import { supabaseForRequest } from "@/lib/supabase/server";

export type OfficeState = { ok: boolean; message: string };

const toMinutes = (t: unknown) => {
  const m = /^(\d{2}):(\d{2})$/.exec(String(t ?? ""));
  if (!m) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
};

export async function saveOffice(_: OfficeState, form: FormData): Promise<OfficeState> {
  await requireOwner();
  const room = String(form.get("room") ?? "").trim().slice(0, 40);
  if (!room) return { ok: false, message: "Add the room." };
  const paused = String(form.get("pausedUntil") ?? "").trim();
  if (paused && !/^\d{4}-\d{2}-\d{2}$/.test(paused)) return { ok: false, message: "The pause date doesn't look right." };

  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("slots") ?? "[]"));
  } catch {
    return { ok: false, message: "Something went wrong reading the times. Reload the page and try again." };
  }
  if (!Array.isArray(raw) || raw.length > 60) return { ok: false, message: "That's too many times." };

  const slots: Slot[] = [];
  for (const r of raw as { day: unknown; from: unknown; to: unknown }[]) {
    const day = Number(r.day);
    const start = toMinutes(r.from);
    const end = toMinutes(r.to);
    if (!Number.isInteger(day) || day < 0 || day > 6) return { ok: false, message: "Pick a day for every time." };
    if (Number.isNaN(start) || Number.isNaN(end)) return { ok: false, message: `Add both times for ${DAY_NAMES[day]}.` };
    if (end <= start) return { ok: false, message: `On ${DAY_NAMES[day]}, ${formatTime(end)} is before ${formatTime(start)}.` };
    const clash = slots.find((s) => s.day === day && start < s.end && s.start < end);
    if (clash) {
      return { ok: false, message: `Two ${DAY_NAMES[day]} times overlap (${formatTime(clash.start)}–${formatTime(clash.end)} and ${formatTime(start)}–${formatTime(end)}). Join them into one, or change one.` };
    }
    slots.push({ day, start, end });
  }

  const supabase = await supabaseForRequest();
  const { error } = await supabase.rpc("save_office_hours", { p_room: room, p_paused_until: paused || null, p_slots: slots });
  if (error) {
    console.error("office hours: could not save:", error.code, error.message);
    return { ok: false, message: "It couldn't be saved. Try again, and if it keeps happening, tell Qanita." };
  }
  updateTag(OFFICE_TAG);
  return { ok: true, message: "Saved. The site shows the new hours now." };
}
