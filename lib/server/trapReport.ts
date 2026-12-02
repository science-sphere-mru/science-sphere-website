import "server-only";

// The trap summary email: every visit not yet reported, counted by trap,
// country and internet address. Sent by the daily job (app/api/keep-alive)
// and by "Send report now" in the dashboard. If the email fails, the visits
// stay unreported and go in the next one.

import { MAIN_EMAIL } from "@/lib/pitch";
import { SITE_URL } from "@/lib/site";
import { supabaseSecret } from "@/lib/supabase/secret";
import { emailReady, esc, sendEmail } from "./email";

/** How long visits (and their internet addresses) are kept. */
const KEEP_DAYS = 30;

const countryName = (code: string) => {
  if (!/^[A-Z]{2}$/.test(code)) return "unknown";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};

const tally = (list: string[]) =>
  [...list.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Etc/GMT+6", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export type ReportResult = { ok: boolean; sent: number; message: string };

/** The email itself, from the visits being reported (oldest first). */
export function trapEmail(data: { at: string; trap: string; country: string; ip: string }[]) {
  const n = data.length;
  const traps = tally(data.map((v) => v.trap));
  const countries = tally(data.map((v) => countryName(v.country)));
  const ips = tally(data.map((v) => v.ip).filter(Boolean)).slice(0, 10);
  const span = `${when(data[0].at)} to ${when(data[n - 1].at)} (Calgary time)`;
  const subject = `Trap report: ${n} ${n === 1 ? "visit" : "visits"} · Science Sphere`;
  const dashboard = `${SITE_URL}/admin/traps`;
  const list = (rows: [string, number][]) => rows.map(([k, c]) => `${c} × ${k}`);

  const text = [
    `${n} ${n === 1 ? "visit" : "visits"} to trap pages, ${span}.`,
    "",
    "These are addresses this site doesn't have, tried by scanners looking for a way in. It doesn't mean anyone got in.",
    "",
    "WHICH TRAPS",
    ...list(traps),
    "",
    "FROM",
    ...list(countries),
    ...(ips.length ? ["", "BUSIEST INTERNET ADDRESSES", ...list(ips)] : []),
    "",
    `Every visit: ${dashboard} (owners only, from Canada)`,
  ].join("\n");

  const table = (title: string, rows: [string, number][]) => `
<h2 style="margin:18px 0 6px;font-size:15px;text-transform:uppercase;letter-spacing:.04em">${title}</h2>
<table style="border-collapse:collapse">${rows.map(([k, c]) => `<tr><td style="padding:3px 14px 3px 0;text-align:right;font-weight:bold">${c}</td><td style="padding:3px 0">${esc(k)}</td></tr>`).join("")}</table>`;

  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;padding:24px;background:#ebe8df;color:#0b0c0e;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55">
<div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #d6d2c6;padding:28px">
<p style="margin:0 0 4px;font-family:monospace;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#6b6d72">specimen // trap report</p>
<h1 style="margin:0 0 12px;font-size:22px">${n} ${n === 1 ? "visit" : "visits"} to trap pages</h1>
<p style="margin:0 0 6px">${esc(span)}</p>
<p style="margin:0;color:#6b6d72">These are addresses this site doesn't have, tried by scanners looking for a way in. It doesn't mean anyone got in.</p>
${table("Which traps", traps)}${table("From", countries)}${ips.length ? table("Busiest internet addresses", ips) : ""}
<p style="margin:20px 0 0"><a href="${esc(dashboard)}">See every visit in the dashboard</a> <span style="color:#6b6d72">(owners only, from Canada)</span></p>
</div></body></html>`;

  return { subject, text, html };
}

export async function sendTrapReport(): Promise<ReportResult> {
  const db = supabaseSecret();
  if (!db) return { ok: false, sent: 0, message: "Supabase isn't set up." };

  // tidy up: visits older than 30 days go
  await db.from("trap_visits").delete().lt("at", new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString());

  const { data, error } = await db.from("trap_visits").select("id, at, trap, country, ip").eq("reported", false).order("id").limit(5000);
  if (error) {
    console.error("trap report: couldn't read visits:", error.code, error.message);
    return { ok: false, sent: 0, message: "The visits couldn't be read. Has part 9 of the database setup been run?" };
  }
  if (!data.length) return { ok: true, sent: 0, message: "No new trap visits since the last report, so no email was sent." };
  if (!emailReady()) return { ok: false, sent: 0, message: "Email isn't set up (RESEND_API_KEY)." };

  const n = data.length;
  const { subject, text, html } = trapEmail(data);
  const res = await sendEmail({ to: [MAIN_EMAIL], subject, text, html });
  if (!res.ok) {
    console.error("trap report: the email failed:", res.error);
    return { ok: false, sent: 0, message: "The email couldn't be sent. These visits will go in the next report." };
  }
  await db.from("trap_visits").update({ reported: true }).eq("reported", false).lte("id", data[n - 1].id);
  return { ok: true, sent: n, message: `Report sent to ${MAIN_EMAIL} (${n} ${n === 1 ? "visit" : "visits"}).` };
}
