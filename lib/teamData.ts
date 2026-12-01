import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabaseReady } from "./supabase/config";
import { type Member, team as BUILT_IN } from "./team";

export const TEAM_TAG = "team";

/** A Team card as stored in Supabase (table team_members). */
export type TeamRow = {
  id: string;
  email: string | null;
  name: string;
  role_line: string;
  expertise: string[];
  degree: string[];
  bio: [string, string][];
  id_number: string;
  serial: string;
  photo_url: string;
  card_photo_url: string;
  face_aspect: number;
  face_scale: number;
  position: number;
  visible: boolean;
};

export const TEAM_COLUMNS =
  "id, email, name, role_line, expertise, degree, bio, id_number, serial, photo_url, card_photo_url, face_aspect, face_scale, position, visible";

/** A stored card as the Team page and ID cards use it; faces alternate left and right in order. */
export function toMember(r: TeamRow, index: number): Member {
  return {
    id: r.id,
    name: r.name,
    role: r.role_line,
    expertise: r.expertise.length ? r.expertise : ["science"],
    degree: r.degree,
    bio: r.bio,
    idNumber: r.id_number,
    serial: r.serial,
    photo: r.photo_url || "/team/placeholder.svg",
    cardPhoto: r.card_photo_url || "/team/placeholder.svg",
    side: index % 2 === 0 ? "left" : "right",
    faceAspect: r.face_aspect,
    faceScale: r.face_scale,
  };
}

/**
 * The cards that are switched on, in order. Cached (the dashboard refreshes
 * this tag when a card is saved); if Supabase can't be reached, the built-in
 * team is used and it tries again in a few minutes.
 */
export async function getTeam(): Promise<Member[]> {
  "use cache";
  cacheTag(TEAM_TAG);
  if (!supabaseReady) {
    cacheLife("hours");
    return BUILT_IN;
  }
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { data, error } = await supabase.from("team_members").select(TEAM_COLUMNS).eq("visible", true).order("position");
  if (error || !data) {
    console.error("team: could not load:", error?.code, error?.message);
    cacheLife("minutes");
    return BUILT_IN;
  }
  cacheLife("hours");
  return (data as TeamRow[]).map(toMember);
}
