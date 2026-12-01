import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_OFFICE, type Office } from "./officeHours";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabaseReady } from "./supabase/config";

export const OFFICE_TAG = "office-hours";

/**
 * The office hours as visitors see them. Cached (the dashboard refreshes this
 * tag when an owner saves); if Supabase can't be reached, today's built-in
 * hours are used and it tries again in a few minutes.
 */
export async function getOffice(): Promise<Office> {
  "use cache";
  cacheTag(OFFICE_TAG);
  if (!supabaseReady) {
    cacheLife("hours");
    return DEFAULT_OFFICE;
  }
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const [hours, settings] = await Promise.all([
    supabase.from("office_hours").select("day, start_minute, end_minute"),
    supabase.from("office_settings").select("room, paused_until").maybeSingle(),
  ]);
  if (hours.error || settings.error || !hours.data) {
    console.error("office hours: could not load:", hours.error?.message ?? settings.error?.message);
    cacheLife("minutes");
    return DEFAULT_OFFICE;
  }
  cacheLife("hours");
  return {
    room: settings.data?.room ?? DEFAULT_OFFICE.room,
    pausedUntil: settings.data?.paused_until ?? null,
    slots: hours.data.map((h) => ({ day: h.day, start: h.start_minute, end: h.end_minute })),
  };
}
