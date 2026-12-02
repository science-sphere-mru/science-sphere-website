import "server-only";

// The two emails a pitch sends: one to the magazine inbox, one thanking the person who pitched.
import { MAIN_EMAIL, type PitchFields, pitchLabels } from "@/lib/pitch";
import { SITE_URL } from "@/lib/site";
import { esc } from "./email";

export type SavedFile = { name: string; path: string; size: number };

const mb = (bytes: number) => (bytes < 100 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))}KB` : `${(bytes / 1024 / 1024).toFixed(1)}MB`);
const para = (s: string) => esc(s.trim()).replace(/\n/g, "<br>");
const small = "font-family:monospace;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#6b6d72";
const h2 = "margin:0 0 6px;font-size:15px;text-transform:uppercase;letter-spacing:.04em";

const shell = (body: string) => `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;padding:24px;background:#ebe8df;color:#0b0c0e;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55">
<div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #d6d2c6;padding:28px">${body}</div></body></html>`;

/** To the magazine inbox. Pressing Reply answers the person who pitched. */
export function inboxEmail(id: string, p: PitchFields, files: SavedFile[]) {
  const l = pitchLabels(p);
  const rows: [string, string][] = [
    ["Name", p.name],
    ["Email", p.email],
    ["Degree and program", p.program],
    ["Year", p.year],
    ["Type of story", l.type],
    ["Subject", l.subject],
    ["Format", p.formats.join(", ")],
  ];
  if (l.editor) rows.push(["Editor for this subject", `${l.editor.name} (${l.editor.role})`]);
  const dashboard = `${SITE_URL}/admin/pitches#p-${id}`;

  const subject = `Pitch: ${l.type} · ${l.subject} · ${p.name.trim()}`;
  const text = [
    `New pitch from ${p.name.trim()}. Reply to this email to answer them directly.`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    "THE PITCH",
    p.angle.trim(),
    "",
    "WHY SCIENCE SPHERE",
    p.why.trim(),
    "",
    "FILES",
    files.length ? files.map((f) => `- ${f.name} (${mb(f.size)})`).join("\n") : "No files.",
    files.length ? `Open them in the dashboard (owners only): ${dashboard}` : "",
  ].join("\n");

  const html = shell(`
<p style="margin:0 0 4px;${small}">specimen // new pitch</p>
<h1 style="margin:0 0 16px;font-size:22px">${esc(l.type)} · ${esc(l.subject)}</h1>
<p style="margin:0 0 18px">From <strong>${esc(p.name.trim())}</strong>. Reply to this email to answer them directly.</p>
<table style="border-collapse:collapse;width:100%;margin-bottom:20px">
${rows.map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#6b6d72;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>`).join("\n")}
</table>
<h2 style="${h2}">The pitch</h2>
<p style="margin:0 0 18px">${para(p.angle)}</p>
<h2 style="${h2}">Why Science Sphere</h2>
<p style="margin:0 0 18px">${para(p.why)}</p>
<h2 style="${h2}">Files</h2>
${
  files.length
    ? `<ul style="margin:0 0 10px;padding-left:20px">${files.map((f) => `<li>${esc(f.name)} <span style="color:#6b6d72">(${mb(f.size)})</span></li>`).join("")}</ul>
<p style="margin:0"><a href="${esc(dashboard)}">Open them in the dashboard</a> <span style="color:#6b6d72">(owners only)</span></p>`
    : `<p style="margin:0">No files.</p>`
}`);

  return { subject, text, html };
}

/**
 * To the person who pitched, so they know it arrived. Their reply goes to the
 * magazine inbox. On purpose it repeats nothing they typed except a first
 * name, so nobody can use the form to send their own words to someone else.
 */
export function thanksEmail(p: PitchFields) {
  const word = p.name.trim().split(/\s+/)[0] ?? "";
  const first = /^[\p{L}'’-]{1,30}$/u.test(word) ? word : "there";
  const subject = "We got your pitch! · Science Sphere";
  const text = [
    `Hi ${first},`,
    "",
    "Thank you for pitching to Science Sphere! Your idea is with the editors, and we usually reply within a week.",
    "",
    `Questions in the meantime? Just reply to this email, or write to ${MAIN_EMAIL}.`,
    "",
    "The Science Sphere team",
    SITE_URL,
  ].join("\n");
  const html = shell(`
<p style="margin:0 0 4px;${small}">transmission received</p>
<h1 style="margin:0 0 16px;font-size:22px">Thank you, ${esc(first)}!</h1>
<p>Your pitch is with the editors, and we usually reply within a week.</p>
<p>Questions in the meantime? Just reply to this email, or write to <a href="mailto:${MAIN_EMAIL}">${MAIN_EMAIL}</a>.</p>
<p style="margin:18px 0 0">The Science Sphere team<br><a href="${esc(SITE_URL)}">${esc(SITE_URL.replace(/^https?:\/\//, ""))}</a></p>`);
  return { subject, text, html };
}
