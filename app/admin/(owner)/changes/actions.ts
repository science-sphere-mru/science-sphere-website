"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireOwner } from "@/lib/admin/session";
import { LANDING_CARD_TAG } from "@/lib/landingCardData";
import { OFFICE_TAG } from "@/lib/officeHoursData";
import { TEAM_TAG } from "@/lib/teamData";
import { supabaseForRequest } from "@/lib/supabase/server";

/** Put back everything one save changed (see undo_change in supabase/migrations/006_undo.sql). */
export async function undoChange(logId: number): Promise<{ ok: boolean; message: string }> {
  await requireOwner();
  if (!Number.isInteger(logId) || logId < 1) return { ok: false, message: "That change couldn't be found." };
  const supabase = await supabaseForRequest();
  const { data, error } = await supabase.rpc("undo_change", { p_log_id: logId });
  if (error) {
    console.error("undo: failed:", error.code, error.message);
    return { ok: false, message: "That couldn't be undone. It may clash with a later change." };
  }
  for (const tag of [LANDING_CARD_TAG, OFFICE_TAG, TEAM_TAG]) updateTag(tag);
  revalidatePath("/admin", "layout");
  return { ok: true, message: data ? "Undone. The site shows the earlier version now." : "Nothing needed undoing." };
}
