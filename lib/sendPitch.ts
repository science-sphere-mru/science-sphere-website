// The browser's half of sending a pitch: get upload links, send each file
// straight to storage (showing how far along it is), then send the answers.
// The server's half is app/pitch/actions.ts.
import { type SendResult, type Upload, preparePitch, sendPitch } from "@/app/pitch/actions";
import { type Pitch, pitchFileType } from "./pitch";

function upload(u: Upload, file: File, onProgress: (loaded: number) => void) {
  return new Promise<boolean>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", u.url);
    xhr.setRequestHeader("content-type", u.contentType);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.send(file);
  });
}

export type Sent = SendResult | { ok: false; error: string; robot: true };

/** Sends the pitch. `onProgress` gets 0 to 1 while files upload. */
export async function submitPitch(pitch: Pitch, turnstileToken: string, website: string, onProgress: (fraction: number) => void): Promise<Sent> {
  const { files, ...fields } = pitch;
  try {
    const prep = await preparePitch(
      files.map((f) => ({ name: f.name, size: f.size, type: pitchFileType(f.name, f.type) })),
      turnstileToken,
    );
    if (!prep.ok) return prep.robot ? { ok: false, error: prep.error, robot: true } : prep;

    const total = files.reduce((n, f) => n + f.size, 0) || 1;
    let done = 0;
    for (const [i, u] of prep.uploads.entries()) {
      const ok = await upload(u, files[i], (loaded) => onProgress((done + loaded) / total));
      if (!ok) return { ok: false, error: `${u.name} didn't upload. Check your connection and try again, or put a link to it in your pitch.` };
      done += files[i].size;
    }
    onProgress(1);

    return await sendPitch(prep.ticket, fields, prep.uploads.map((u) => ({ name: u.name, path: u.path })), website);
  } catch {
    return { ok: false, error: "Your pitch couldn't reach us. Check your connection and try again." };
  }
}
