import "server-only";

// Sends email through Resend (resend.com), using its web API directly.
//
// RESEND_API_KEY     a Resend API key with "Sending access" to sciencesphere.ca only
//                    (Vercel → Settings → Environment Variables). Never put it in the code.
// PITCH_FROM_EMAIL   optional: who the emails come from. Normally
//                    "Science Sphere <no-reply@sciencesphere.ca>".

const FROM = process.env.PITCH_FROM_EMAIL || "Science Sphere <no-reply@sciencesphere.ca>";

export type Email = { to: string[]; subject: string; html: string; text: string; replyTo?: string };

export const emailReady = () => Boolean(process.env.RESEND_API_KEY);

export async function sendEmail(email: Email): Promise<{ ok: boolean; error?: string }> {
  if (!emailReady()) return { ok: false, error: "RESEND_API_KEY isn't set" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: email.to, subject: email.subject, html: email.html, text: email.text, reply_to: email.replyTo }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { ok: false, error: `Resend said ${res.status}: ${(await res.text()).slice(0, 300)}` };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

/** Makes text safe to put inside an email's HTML. */
export function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
