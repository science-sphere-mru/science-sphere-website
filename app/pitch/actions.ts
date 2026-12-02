"use server";

// Sending a pitch, in two steps:
//   1. preparePitch: checks the robot test (Cloudflare Turnstile) and the
//      hourly limit, then gives the browser one-time upload links, one per
//      file, so files go straight to private storage (they're too big to pass
//      through the website itself). It also gives a signed ticket for step 2.
//   2. sendPitch: the answers are checked again, saved in the pitches table,
//      and emailed to the magazine inbox, plus a thank-you to the person.

import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { MAIN_EMAIL, MAX_FILES, MAX_FILE_MB, type PitchErrors, type PitchFields, checkPitch, formats, pitchFileType } from "@/lib/pitch";
import { emailReady, sendEmail } from "@/lib/server/email";
import { type SavedFile, inboxEmail, thanksEmail } from "@/lib/server/pitchEmails";
import { supabaseSecret } from "@/lib/supabase/secret";

const BUCKET = "pitch-files";
/** At most this many pitches an hour from one internet address, and from everyone together. */
const PER_HOUR = 5;
const ALL_PER_HOUR = 60;
/** How long a ticket from step 1 lasts (time enough to upload big files on a slow connection). */
const TICKET_MINUTES = 60;

const WENT_WRONG = `Your pitch didn't send. Your answers are still here, so try again in a minute. If it keeps happening, email it to ${MAIN_EMAIL}.`;
const TOO_MANY = "That's a lot of pitches in one hour! Please try again a bit later.";

export type FileInfo = { name: string; size: number; type: string };
export type Upload = { name: string; path: string; url: string; contentType: string };
export type PrepareResult = { ok: true; ticket: string; uploads: Upload[] } | { ok: false; error: string; robot?: boolean };
export type SendResult = { ok: true } | { ok: false; error: string; fields?: PitchErrors };

/** A file name that's safe in a storage path: letters, numbers, dots, dashes. */
function safeName(name: string) {
  const clean = name
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/-\./g, ".")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(-80);
  return clean || "file";
}

const secret = () => process.env.SUPABASE_SECRET_KEY ?? "";

async function senderIp() {
  const h = await headers();
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** A scrambled form of the sender's internet address: enough to spot a flood, without keeping the address. */
const hashIp = (ip: string) => createHash("sha256").update(`${ip}|${secret()}`).digest("hex").slice(0, 32);

const sign = (body: string) => createHmac("sha256", secret()).update(`pitch|${body}`).digest("base64url");

function readTicket(ticket: string): string | null {
  const [id, exp, sig] = String(ticket).split(".");
  if (!id || !exp || !sig || !/^[0-9a-f-]{36}$/.test(id) || Number(exp) < Date.now()) return null;
  const want = Buffer.from(sign(`${id}.${exp}`));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? id : null;
}

/** Cloudflare's robot test. Skipped until its keys are added in Vercel. */
async function passedTurnstile(token: string, ip: string) {
  const key = process.env.TURNSTILE_SECRET_KEY;
  if (!key) return true;
  if (!token) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: key, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(8000),
    });
    const out = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!out.success) console.warn("pitch: robot test failed:", out["error-codes"]?.join(", "));
    return Boolean(out.success);
  } catch (err) {
    console.error("pitch: robot test couldn't be checked:", err);
    return false;
  }
}

async function tooMany(db: NonNullable<ReturnType<typeof supabaseSecret>>, hash: string) {
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const [mine, all] = await Promise.all([
    db.from("pitches").select("id", { count: "exact", head: true }).eq("sender_hash", hash).gte("created_at", since),
    db.from("pitches").select("id", { count: "exact", head: true }).gte("created_at", since),
  ]);
  if (mine.error || all.error) {
    console.error("pitch: couldn't count recent pitches:", mine.error?.message ?? all.error?.message);
    return "error";
  }
  return (mine.count ?? 0) >= PER_HOUR || (all.count ?? 0) >= ALL_PER_HOUR;
}

/** Step 1. */
export async function preparePitch(files: FileInfo[], turnstileToken: string): Promise<PrepareResult> {
  const db = supabaseSecret();
  if (!db || !emailReady()) return { ok: false, error: WENT_WRONG };
  if (!Array.isArray(files) || files.length > MAX_FILES) return { ok: false, error: `Please add at most ${MAX_FILES} files.` };
  for (const f of files) {
    const name = String(f?.name ?? "A file").slice(0, 200);
    if (typeof f?.size !== "number" || f.size <= 0 || f.size > MAX_FILE_MB * 1024 * 1024)
      return { ok: false, error: `${name} is empty or over ${MAX_FILE_MB}MB. You can put a link to it in your pitch instead.` };
    if (!pitchFileType(name, String(f?.type ?? ""))) return { ok: false, error: `${name} isn't a kind of file we can take. Use a PDF, Word document, image, sound or video, or put a link to it in your pitch.` };
  }

  const ip = await senderIp();
  if (!(await passedTurnstile(String(turnstileToken ?? ""), ip)))
    return { ok: false, robot: true, error: "We couldn't check that you're not a robot. Please try sending again." };
  const hash = hashIp(ip);
  const limit = await tooMany(db, hash);
  if (limit === "error") return { ok: false, error: WENT_WRONG };
  if (limit) return { ok: false, error: TOO_MANY };

  const id = randomUUID();
  const uploads: Upload[] = [];
  for (const [i, f] of files.entries()) {
    const path = `${id}/${i + 1}-${safeName(String(f.name))}`;
    const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !data) {
      console.error("pitch: couldn't make an upload link:", error?.message);
      return { ok: false, error: WENT_WRONG };
    }
    uploads.push({ name: String(f.name).slice(0, 200), path, url: data.signedUrl, contentType: pitchFileType(f.name, f.type) });
  }
  const exp = Date.now() + TICKET_MINUTES * 60 * 1000;
  return { ok: true, ticket: `${id}.${exp}.${sign(`${id}.${exp}`)}`, uploads };
}

/** Step 2. `website` is a box people can't see; only robots fill it in. */
export async function sendPitch(ticket: string, pitch: PitchFields, files: { name: string; path: string }[], website: string): Promise<SendResult> {
  // a robot: pretend it worked, and keep nothing
  if (website) return { ok: true };

  const db = supabaseSecret();
  if (!db || !emailReady()) return { ok: false, error: WENT_WRONG };
  const hash = hashIp(await senderIp());
  const id = readTicket(ticket);
  if (!id || !Array.isArray(files) || files.length > MAX_FILES) return { ok: false, error: WENT_WRONG };

  // only the fields we know, as text, so nothing extra sneaks into the table
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const p: PitchFields = {
    name: str(pitch?.name).trim(),
    email: str(pitch?.email).trim(),
    program: str(pitch?.program).trim(),
    year: str(pitch?.year),
    type: str(pitch?.type),
    typeOther: str(pitch?.typeOther).trim(),
    subject: str(pitch?.subject),
    subjectOther: str(pitch?.subjectOther).trim(),
    formats: Array.isArray(pitch?.formats) ? [...new Set(pitch.formats.map(str))].filter((f) => (formats as readonly string[]).includes(f)) : [],
    angle: str(pitch?.angle).trim(),
    why: str(pitch?.why).trim(),
  };
  if (p.type !== "idea") p.typeOther = "";
  if (p.subject !== "other") p.subjectOther = "";
  const fields = checkPitch(p);
  if (Object.keys(fields).length) return { ok: false, error: "Some answers need another look.", fields };

  // the files must be the ones uploaded for this pitch, and really be there
  const saved: SavedFile[] = [];
  if (files.length) {
    const { data: listed, error } = await db.storage.from(BUCKET).list(id, { limit: 100 });
    if (error) {
      console.error("pitch: couldn't list the files:", error.message);
      return { ok: false, error: WENT_WRONG };
    }
    for (const f of files) {
      const path = str(f?.path);
      const found = path.startsWith(`${id}/`) && listed?.find((o) => `${id}/${o.name}` === path);
      if (!found) return { ok: false, error: `${str(f?.name).slice(0, 200) || "A file"} didn't finish uploading. Please try sending again.` };
      saved.push({ name: str(f.name).slice(0, 200) || found.name, path, size: Number(found.metadata?.size ?? 0) });
    }
  }

  const { error: insertError } = await db.from("pitches").insert({
    id,
    name: p.name,
    email: p.email,
    program: p.program,
    year: p.year,
    story_type: p.type,
    story_type_other: p.typeOther,
    subject: p.subject,
    subject_other: p.subjectOther,
    formats: p.formats,
    angle: p.angle,
    why: p.why,
    files: saved,
    sender_hash: hash,
  });
  if (insertError) {
    // 23505: this pitch was already saved (e.g. Send pressed twice)
    if (insertError.code === "23505") return { ok: true };
    console.error("pitch: couldn't save:", insertError.code, insertError.message);
    return { ok: false, error: WENT_WRONG };
  }

  // From here on the pitch is safe in the dashboard, so a failed email doesn't fail it.
  const toInbox = await sendEmail({ to: [MAIN_EMAIL], replyTo: p.email, ...inboxEmail(id, p, saved) });
  if (toInbox.ok) await db.from("pitches").update({ emailed: true }).eq("id", id);
  else console.error("pitch: saved, but the email to the inbox failed:", toInbox.error);

  const thanks = await sendEmail({ to: [p.email], replyTo: MAIN_EMAIL, ...thanksEmail(p) });
  if (!thanks.ok) console.error("pitch: the thank-you email failed:", thanks.error);

  return { ok: true };
}
