"use client";

import { useState } from "react";
import type { IssueRow } from "@/lib/issuesData";
import { type IssueState, saveCover, savePages } from "../actions";
import { type Found, type ReadPage, readCover, readImages, readPdf } from "../readPages";
import { uploadFile } from "../upload";
import styles from "../../../admin.module.css";

type Mode = "pdf" | "images";

/**
 * Step 2: the pages. From a PDF (each page drawn as an image in the browser,
 * with its links and QR codes picked up) or from one image per page. The pages
 * then upload straight to the issue's storage.
 */
export default function PagesTool({ row }: { row: IssueRow }) {
  const [mode, setMode] = useState<Mode>("pdf");
  const [images, setImages] = useState<File[]>([]);
  const [status, setStatus] = useState<{ text: string; progress: number } | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [result, setResult] = useState<IssueState | null>(null);
  const busy = status !== null;

  const replaceOk = () =>
    !row.pages.length ||
    confirm(`This replaces all ${row.pages.length} pages of Issue #${row.number}${row.hotspots.length ? `, and its ${row.hotspots.length} links, videos and sounds,` : ""} with the new ones. Go ahead? (Undo in the Change log can put the old ones back.)`);

  /** Upload the pages one by one, then save them on the issue. */
  const finish = async (pages: ReadPage[], hotspots: unknown[], what: Found) => {
    const batch = Date.now();
    const urls: string[] = [];
    for (const [i, p] of pages.entries()) {
      setStatus({ text: `Uploading page ${i + 1} of ${pages.length}…`, progress: (i + 1) / pages.length });
      urls.push(await uploadFile(row.id, `${batch}/page-${String(i + 1).padStart(2, "0")}.${p.ext}`, p.blob));
    }
    setStatus({ text: "Saving…", progress: 1 });
    const res = await savePages(row.id, urls, urls[0], hotspots);
    setFound(res.ok ? what : null);
    setResult(res);
    setStatus(null);
  };

  const fromPdf = async (file: File | undefined) => {
    if (!file || !replaceOk()) return;
    setResult(null);
    setFound(null);
    try {
      setStatus({ text: "Opening the PDF…", progress: 0 });
      const read = await readPdf(file, (done, total) => setStatus({ text: `Turning page ${done} of ${total} into an image…`, progress: done / total }));
      await finish(read.pages, read.hotspots, read.found);
    } catch (err) {
      console.error(err);
      setStatus(null);
      setResult({ ok: false, message: "That PDF couldn't be read. Try downloading it again (Canva: Share → Download → PDF Standard)." });
    }
  };

  const fromImages = async () => {
    if (!images.length || !replaceOk()) return;
    setResult(null);
    try {
      const read = await readImages(images, (done, total) => setStatus({ text: `Preparing page ${done} of ${total}…`, progress: done / total }));
      await finish(read.pages, read.hotspots, read.found);
      setImages([]);
    } catch (err) {
      console.error(err);
      setStatus(null);
      setResult({ ok: false, message: "Those images couldn't be read. Use JPG, PNG or WebP." });
    }
  };

  const newCover = async (file: File | undefined) => {
    if (!file) return;
    try {
      setStatus({ text: "Uploading the cover…", progress: 0.5 });
      const c = await readCover(file);
      const url = await uploadFile(row.id, `cover-${Date.now()}.${c.ext}`, c.blob);
      setResult(await saveCover(row.id, url));
    } catch {
      setResult({ ok: false, message: "That cover couldn't be used. Try a JPG or PNG." });
    }
    setStatus(null);
  };

  const move = (i: number, d: -1 | 1) =>
    setImages((old) => {
      const next = [...old];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });

  return (
    <div className={styles.panel}>
      <p className="label">2 {"//"} the pages</p>
      <p className={styles.note} style={{ margin: "8px 0" }}>
        {row.pages.length ? `${row.pages.length} pages now. Adding new pages replaces them.` : "No pages yet."}
      </p>
      <div className={styles.seg} role="radiogroup" aria-label="Pages from">
        <label>
          <input type="radio" name="mode" checked={mode === "pdf"} onChange={() => setMode("pdf")} />
          From a PDF
        </label>
        <label>
          <input type="radio" name="mode" checked={mode === "images"} onChange={() => setMode("images")} />
          Page images
        </label>
      </div>

      {mode === "pdf" ? (
        <label className={styles.drop} style={{ marginTop: 10 }}>
          <input type="file" accept="application/pdf" disabled={busy} onChange={(e) => fromPdf(e.target.files?.[0])} />
          Choose the PDF
          <br />
          <span className={styles.note}>From Canva: Share → Download → PDF Standard</span>
        </label>
      ) : (
        <>
          <label className={styles.drop} style={{ marginTop: 10 }}>
            <input type="file" accept="image/*" multiple disabled={busy} onChange={(e) => setImages([...(e.target.files ?? [])])} />
            Choose the page images (one per page)
          </label>
          {images.length > 0 && (
            <>
              <ul className={styles.pageOrder}>
                {images.map((f, i) => (
                  <li key={`${f.name}-${i}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={URL.createObjectURL(f)} alt={`Page ${i + 1}`} />
                    <span>
                      <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move page ${i + 1} earlier`}>
                        ←
                      </button>
                      {i + 1}
                      <button type="button" disabled={i === images.length - 1} onClick={() => move(i, 1)} aria-label={`Move page ${i + 1} later`}>
                        →
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
              <button type="button" className={styles.button} style={{ marginTop: 10 }} disabled={busy} onClick={fromImages}>
                Use these {images.length} pages
              </button>
            </>
          )}
        </>
      )}

      {status && (
        <>
          <div className={styles.progressBar}>
            <span style={{ width: `${Math.round(status.progress * 100)}%` }} />
          </div>
          <p className={styles.note} role="status">
            {status.text}
          </p>
        </>
      )}
      {found && (
        <ul className={styles.foundList}>
          <li>{found.links} web links found in the PDF</li>
          <li>{found.qr} QR codes read and turned into links</li>
          <li>{found.jumps} links to other pages found</li>
        </ul>
      )}
      {result?.message && (
        <p className={`${styles.message} ${result.ok ? styles.ok : styles.error}`} role="status">
          {result.message}
        </p>
      )}

      <div className={styles.field} style={{ marginTop: 18 }}>
        Cover
        <span className={styles.hint}>
          {row.cover_url && row.cover_url !== row.pages[0] ? "Its own cover image." : "Page 1 (used automatically)."}
        </span>
        <label className={`${styles.linkButton}`} style={{ marginTop: 6, display: "inline-block", position: "relative" }}>
          Use a different cover image
          <input type="file" accept="image/*" disabled={busy} onChange={(e) => newCover(e.target.files?.[0])} style={{ position: "absolute", inset: 0, opacity: 0 }} />
        </label>
      </div>
      <p className={styles.note} style={{ marginTop: 10 }}>
        Not using Canva? Choose <b>Page images</b> and upload one image per page.
      </p>
    </div>
  );
}
