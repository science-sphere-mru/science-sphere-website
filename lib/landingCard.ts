// The first card on the landing page. Owners set it in the dashboard
// (/admin/landing-card); it's kept in Supabase (table landing_cards).
// When no card is scheduled for right now, the default "Pitch a story" card shows.

import { TIME_ZONE } from "./officeHours";

export type CardKind = "pitch_story" | "pitch_meeting" | "event" | "announcement";
export type CardButton = { label: string; url: string };

export type LandingCard = {
  id: string;
  kind: CardKind;
  topLine: string;
  title: string;
  /** ISO times; the countdown counts to startsAt */
  startsAt: string | null;
  endsAt: string | null;
  location: string;
  blurb: string;
  countdown: boolean;
  buttons: CardButton[];
  showFrom: string;
  /** after this, back to the default card */
  showUntil: string | null;
  status: "draft" | "live";
};

export const kindNames: Record<CardKind, string> = {
  pitch_story: "Pitch a story",
  pitch_meeting: "Pitch meeting",
  event: "Event",
  announcement: "Announcement",
};

/** The card that shows whenever nothing else is scheduled. */
export const DEFAULT_CARD: LandingCard = {
  id: "default",
  kind: "pitch_story",
  topLine: "specimen // open_call // always open",
  title: "Pitch a story",
  startsAt: null,
  endsAt: null,
  location: "",
  blurb: "Write, draw, film or record something about science. Whatever your idea, we want to hear it.",
  countdown: false,
  buttons: [{ label: "Pitch a story →", url: "/pitch" }],
  showFrom: "2000-01-01T00:00:00Z",
  showUntil: null,
  status: "live",
};

/** The live card for this moment: the most recently started one that hasn't ended, or the default. */
export function pickCard(cards: LandingCard[], now: number): LandingCard {
  const showing = cards.filter(
    (c) => c.status === "live" && Date.parse(c.showFrom) <= now && (!c.showUntil || Date.parse(c.showUntil) > now),
  );
  showing.sort((a, b) => Date.parse(b.showFrom) - Date.parse(a.showFrom));
  return showing[0] ?? DEFAULT_CARD;
}

// ---------- Calgary time (UTC-6 all year) ----------

const OFFSET = "-06:00";
const calgary = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, ...opts });

/** "2026-12-07" + "12:30" (Calgary) → an ISO time */
export function fromCalgary(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const d = new Date(`${date}T${time}:00${OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** an ISO time → { date: "2026-12-07", time: "12:30" } in Calgary, for the dashboard's boxes */
export function toCalgary(iso: string | null) {
  if (!iso) return { date: "", time: "" };
  const parts = calgary({ year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

/** 7:00am Calgary time on the morning after this moment: when a finished event's card steps aside */
export function morningAfter(iso: string) {
  const { date } = toCalgary(iso);
  const [y, m, d] = date.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
  return fromCalgary(next, "07:00")!;
}

/** "Monday, December 7" */
export const dayText = (iso: string) => calgary({ weekday: "long", month: "long", day: "numeric" }).format(new Date(iso));

/** "12:30pm" */
export const clockText = (iso: string) =>
  calgary({ hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso)).replace(/\s?([ap])\.?m\.?/i, "$1m").toLowerCase();

/** "12:30pm to 2:00pm", or just "12:30pm" */
export const timeText = (startsAt: string, endsAt: string | null) =>
  endsAt ? `${clockText(startsAt)} to ${clockText(endsAt)}` : clockText(startsAt);

/** "dec 2026" */
export const monthTag = (iso: string) => calgary({ month: "short", year: "numeric" }).format(new Date(iso)).replace(".", "").toLowerCase();

/** The small line at the top, when the owner leaves it blank. */
export function autoTopLine(kind: CardKind, startsAt: string | null) {
  const what = { pitch_story: "open_call", pitch_meeting: "pitch_meeting", event: "event", announcement: "announcement" }[kind];
  return `specimen // ${what}${startsAt ? ` // ${monthTag(startsAt)}` : ""}`;
}

/** Days, hours and minutes left until a moment (never below zero). */
export function timeLeft(iso: string, now: number) {
  const ms = Math.max(0, Date.parse(iso) - now);
  const minutes = Math.ceil(ms / 60_000);
  return { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), minutes: minutes % 60, done: ms === 0 };
}
