"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/admin/session";
import { supabaseForRequest } from "@/lib/supabase/server";

export type PitchState = { ok: boolean; message: string };

/** Remove a pitch and its files for good. */
export async function removePitch(id: string): Promise<PitchState> {
  await requireOwner();
  if (!/^[0-9a-f-]{36}$/.test(id)) return { ok: false, message: "That pitch couldn't be found." };
  const supabase = await supabaseForRequest();
  const { data } = await supabase.from("pitches").select("files").eq("id", id).maybeSingle();
  if (!data) return { ok: false, message: "That pitch couldn't be found." };
  const paths = ((data.files ?? []) as { path: string }[]).map((f) => f.path).filter((p) => p.startsWith(`${id}/`));
  if (paths.length) {
    const { error } = await supabase.storage.from("pitch-files").remove(paths);
    if (error) {
      console.error("pitches: couldn't remove files:", error.message);
      return { ok: false, message: "Its files couldn't be removed. Try again." };
    }
  }
  const { error } = await supabase.from("pitches").delete().eq("id", id);
  if (error) {
    console.error("pitches: couldn't remove:", error.code, error.message);
    return { ok: false, message: "It couldn't be removed. Try again." };
  }
  revalidatePath("/admin/pitches");
  return { ok: true, message: "Pitch removed." };
}
