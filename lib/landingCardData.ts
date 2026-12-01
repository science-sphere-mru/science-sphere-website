import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import type { CardButton, CardKind, LandingCard } from "./landingCard";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabaseReady } from "./supabase/config";

export const LANDING_CARD_TAG = "landing-card";

type Row = {
  id: string;
  kind: CardKind;
  top_line: string;
  title: string;
  starts_at: string | null;
  ends_at: string | null;
  location: string;
  blurb: string;
  countdown: boolean;
  button1_label: string;
  button1_url: string;
  button2_label: string;
  button2_url: string;
  show_from: string;
  show_until: string | null;
  status: "draft" | "live";
};

export const CARD_COLUMNS =
  "id, kind, top_line, title, starts_at, ends_at, location, blurb, countdown, button1_label, button1_url, button2_label, button2_url, show_from, show_until, status";

export function fromRow(r: Row): LandingCard {
  const buttons: CardButton[] = [];
  if (r.button1_label && r.button1_url) buttons.push({ label: r.button1_label, url: r.button1_url });
  if (r.button2_label && r.button2_url) buttons.push({ label: r.button2_label, url: r.button2_url });
  return {
    id: r.id,
    kind: r.kind,
    topLine: r.top_line,
    title: r.title,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    location: r.location,
    blurb: r.blurb,
    countdown: r.countdown,
    buttons,
    showFrom: r.show_from,
    showUntil: r.show_until,
    status: r.status,
  };
}

/**
 * The live cards (current and upcoming), as visitors may see them. The page
 * picks the right one for the moment in the browser, so a card steps aside
 * at its time even without a new visit to the server. Saved changes show at
 * once (the dashboard refreshes this tag).
 */
export async function getLiveCards(): Promise<{ cards: LandingCard[]; at: number }> {
  "use cache";
  cacheTag(LANDING_CARD_TAG);
  const at = Date.now();
  if (!supabaseReady) {
    cacheLife("hours");
    return { cards: [], at };
  }
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const since = new Date(at - 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("landing_cards")
    .select(CARD_COLUMNS)
    .eq("status", "live")
    .or(`show_until.is.null,show_until.gt.${since}`)
    .order("show_from", { ascending: false })
    .limit(20);
  if (error || !data) {
    // couldn't reach Supabase: show the default card, and try again soon
    console.error("landing card: could not load cards:", error?.code, error?.message);
    cacheLife("minutes");
    return { cards: [], at };
  }
  cacheLife("hours");
  return { cards: (data as Row[]).map(fromRow), at };
}
