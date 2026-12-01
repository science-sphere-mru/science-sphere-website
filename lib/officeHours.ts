// Science Sphere's office hours. Owners change them in the dashboard
// (/admin/office-hours); they're kept in Supabase (office_hours, office_settings).
// The top bar's heart, the Contact page's timetable and its "open now" light all
// read them. DEFAULT_OFFICE is only used if Supabase can't be reached.

/**
 * Calgary time. Alberta no longer changes its clocks, so it's UTC-6 all year.
 * ("Etc/GMT+6" is the standard name for UTC-6; the sign is backwards on purpose.)
 * Not "America/Edmonton": browsers and phones still move that back an hour in November.
 */
export const TIME_ZONE = "Etc/GMT+6";
/** Hours to add to Calgary time to get UTC. */
export const UTC_OFFSET_HOURS = 6;

/** One stretch of office hours: day 0 = Sunday ... 6 = Saturday; minutes after midnight, Calgary time. */
export type Slot = { day: number; start: number; end: number };
export type Office = {
  room: string;
  /** "2027-01-06": office hours are paused until this day (exams, holidays) */
  pausedUntil: string | null;
  slots: Slot[];
};

export const DEFAULT_OFFICE: Office = {
  room: "B231B",
  pausedUntil: null,
  slots: [
    { day: 1, start: 14 * 60, end: 16 * 60 },
    { day: 2, start: 15 * 60, end: 16 * 60 },
    { day: 3, start: 10 * 60, end: 13 * 60 },
    { day: 4, start: 11 * 60, end: 16 * 60 },
    { day: 5, start: 11 * 60 + 30, end: 13 * 60 + 30 },
  ],
};

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "1:00pm", "11:30am" */
export function formatTime(minutes: number) {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const h12 = ((h24 + 11) % 12) + 1;
  return `${h12}:${String(m).padStart(2, "0")}${h24 < 12 ? "am" : "pm"}`;
}

/** The stretches of time someone is in on one day, earliest first. */
export function openSpans(office: Office, day: number) {
  return office.slots.filter((s) => s.day === day).sort((a, b) => a.start - b.start);
}

/** The day of the week (0 = Sunday), minutes after midnight and the date ("2026-12-01"), in Calgary. */
export function nowInCalgary(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { day, minutes: Number(get("hour")) * 60 + Number(get("minute")), date: `${get("year")}-${get("month")}-${get("day")}` };
}

/** "Tuesday, January 6" from "2027-01-06" */
export function dateText(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-CA", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Are office hours paused right now? */
export function isPaused(office: Office, now = new Date()) {
  return Boolean(office.pausedUntil && nowInCalgary(now).date < office.pausedUntil);
}

/** Is someone in the office right now? If not, when's the next time? */
export function officeStatus(office: Office, now = new Date()): { open: boolean; text: string } {
  if (isPaused(office, now)) return { open: false, text: `Office hours are paused until ${dateText(office.pausedUntil!)}` };
  const { day, minutes } = nowInCalgary(now);

  const current = openSpans(office, day).find((s) => minutes >= s.start && minutes < s.end);
  if (current) return { open: true, text: `Open now, until ${formatTime(current.end)}` };

  // look ahead up to a week for the next opening
  for (let ahead = 0; ahead < 8; ahead++) {
    const d = (day + ahead) % 7;
    const next = openSpans(office, d).find((s) => ahead > 0 || s.start > minutes);
    if (next) {
      const when = ahead === 0 ? "today" : ahead === 1 ? "tomorrow" : DAY_NAMES[d];
      return { open: false, text: `Closed now. Next open ${when} at ${formatTime(next.start)}` };
    }
  }
  return { open: false, text: "Closed now" };
}

/** The timetable's columns: Monday to Friday always, and the weekend only if it has hours. */
export function weekColumns(office: Office) {
  const days = [1, 2, 3, 4, 5];
  if (office.slots.some((s) => s.day === 6)) days.push(6);
  if (office.slots.some((s) => s.day === 0)) days.push(0);
  return days.map((day) => ({ day, name: DAY_NAMES[day], slots: openSpans(office, day) }));
}

/** The hours the timetable covers: 9am to 5pm, stretched to fit any earlier or later hours. */
export function timetableRange(office: Office) {
  const first = Math.min(9 * 60, ...office.slots.map((s) => Math.floor(s.start / 60) * 60));
  const last = Math.max(17 * 60, ...office.slots.map((s) => Math.ceil(s.end / 60) * 60));
  return { first, last };
}
