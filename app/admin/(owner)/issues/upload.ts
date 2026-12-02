"use client";

import { uploadSlot } from "./actions";

/**
 * Sends one file straight from the browser to the issue's storage (so big
 * videos don't pass through the website), reporting how far along it is.
 * Returns the file's public address.
 */
export async function uploadFile(issueId: string, name: string, file: Blob, onProgress?: (fraction: number) => void): Promise<string> {
  const slot = await uploadSlot(issueId, name);
  if (!slot.ok) throw new Error(slot.message);
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", slot.url);
    xhr.setRequestHeader("content-type", file.type || "application/octet-stream");
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("upload failed"));
    xhr.send(file);
  });
  return slot.publicUrl;
}

/** A file name that's safe in a storage path. */
export const safeName = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(-60) || "file";
