"use client";

import Link from "next/link";
import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
import type { Box, Hotspot } from "@/lib/issues";
import type { IssueRow } from "@/lib/issuesData";
import { type IssueState, saveHotspots } from "../../actions";
import { safeName, uploadFile } from "../../upload";
import styles from "../../../../admin.module.css";

type Kind = Hotspot["kind"];
// a box being drawn has every field optional until its kind is filled in
type Draft = { kind: Kind; page: number; box: Box; label: string; href?: string; to?: number; src?: string; poster?: string; overlay?: boolean };

const KINDS: { kind: Kind; name: string }[] = [
  { kind: "link", name: "Link" },
  { kind: "page", name: "Page jump" },
  { kind: "video", name: "Video" },
  { kind: "audio", name: "Sound" },
];
const MAX_MB = 50;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const r1 = (v: number) => Math.round(v * 10) / 10;

/** What a box does, in a few words, for the list. */
function summary(h: Draft) {
  if (h.kind === "page") return h.to ? `→ page ${h.to}` : "→ page ?";
  if (h.kind === "link") return h.href ? h.href.replace(/^https?:\/\//, "") : "no address yet";
  return h.src ? h.src.split("/").pop()!.replace(/^\d+-/, "") : "no file yet";
}

export default function BoxEditor({ row }: { row: IssueRow }) {
  const [boxes, setBoxes] = useState<Draft[]>(() => row.hotspots.map((h) => ({ ...h }) as Draft));
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number | null>(null);
  const [drawing, setDrawing] = useState<Box | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<IssueState | null>(null);
  const [upload, setUpload] = useState<string | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ mode: "draw" | "move" | "resize"; start: { x: number; y: number }; box: Box; index?: number } | null>(null);

  // warn before leaving with unsaved boxes
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const change = (i: number, patch: Partial<Draft>) => {
    setBoxes((old) => old.map((b, j) => (j === i ? { ...b, ...patch } : b)));
    setDirty(true);
  };
  const remove = (i: number) => {
    setBoxes((old) => old.filter((_, j) => j !== i));
    setSelected(null);
    setDirty(true);
  };
  const onPage = boxes.map((b, i) => ({ b, i })).filter(({ b }) => b.page === page);
  const counts = boxes.reduce<Record<number, number>>((acc, b) => ({ ...acc, [b.page]: (acc[b.page] ?? 0) + 1 }), {});

  /** Where the pointer is on the page, in percent. */
  const at = (e: ReactPointerEvent) => {
    const r = pageRef.current!.getBoundingClientRect();
    return { x: clamp(((e.clientX - r.left) / r.width) * 100, 0, 100), y: clamp(((e.clientY - r.top) / r.height) * 100, 0, 100) };
  };

  const down = (e: ReactPointerEvent, mode: "draw" | "move" | "resize", index?: number) => {
    e.stopPropagation();
    e.preventDefault();
    pageRef.current!.setPointerCapture(e.pointerId);
    const p = at(e);
    const box = index === undefined ? { x: p.x, y: p.y, w: 0, h: 0 } : { ...boxes[index].box };
    gesture.current = { mode, start: p, box, index };
    if (index !== undefined) setSelected(index);
    if (mode === "draw") setDrawing(box);
  };
  const moveTo = (e: ReactPointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const p = at(e);
    const dx = p.x - g.start.x, dy = p.y - g.start.y;
    if (g.mode === "draw") {
      setDrawing({ x: Math.min(g.start.x, p.x), y: Math.min(g.start.y, p.y), w: Math.abs(dx), h: Math.abs(dy) });
    } else if (g.index !== undefined) {
      const b = g.box;
      const next =
        g.mode === "move"
          ? { ...b, x: clamp(b.x + dx, 0, 100 - b.w), y: clamp(b.y + dy, 0, 100 - b.h) }
          : { ...b, w: clamp(b.w + dx, 1, 100 - b.x), h: clamp(b.h + dy, 1, 100 - b.y) };
      change(g.index, { box: { x: r1(next.x), y: r1(next.y), w: r1(next.w), h: r1(next.h) } });
    }
  };
  const up = () => {
    const g = gesture.current;
    gesture.current = null;
    if (g?.mode === "draw") {
      if (drawing && drawing.w > 1 && drawing.h > 0.8) {
        setBoxes((old) => [...old, { kind: "link", page, box: { x: r1(drawing.x), y: r1(drawing.y), w: r1(drawing.w), h: r1(drawing.h) }, label: "", href: "" }]);
        setSelected(boxes.length);
        setDirty(true);
      } else setSelected(null);
      setDrawing(null);
    }
  };

  const uploadMedia = async (i: number, file: File | undefined, field: "src" | "poster") => {
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) {
      setResult({ ok: false, message: `That file is over ${MAX_MB}MB. Make it smaller (e.g. export at 720p), then try again.` });
      return;
    }
    try {
      setUpload(`Uploading ${file.name}… 0%`);
      const url = await uploadFile(row.id, `media/${Date.now()}-${safeName(file.name)}`, file, (f) => setUpload(`Uploading ${file.name}… ${Math.round(f * 100)}%`));
      change(i, { [field]: url });
      setResult(null);
    } catch {
      setResult({ ok: false, message: "The file couldn't be uploaded. Try again." });
    }
    setUpload(null);
  };

  const save = async () => {
    setSaving(true);
    const res = await saveHotspots(row.id, boxes);
    setResult(res);
    if (res.ok) setDirty(false);
    setSaving(false);
  };

  const sel = selected !== null ? boxes[selected] : null;
  const pageImg = row.pages[page - 1];

  return (
    <>
      <div className={styles.strip} role="list" aria-label="Pages">
        {row.pages.map((src, i) => (
          <button
            key={src}
            type="button"
            role="listitem"
            className={styles.stripPage}
            aria-current={page === i + 1}
            onClick={() => {
              setPage(i + 1);
              setSelected(null);
            }}
            aria-label={`Page ${i + 1}${counts[i + 1] ? `, ${counts[i + 1]} boxes` : ""}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" loading="lazy" />
            <b>{i + 1}</b>
            {counts[i + 1] ? <i>{counts[i + 1]}</i> : null}
          </button>
        ))}
      </div>

      <div className={styles.boxEditor}>
        <div>
          <div
            ref={pageRef}
            className={styles.boxPage}
            style={{ backgroundImage: `url(${pageImg})` }}
            onPointerDown={(e) => down(e, "draw")}
            onPointerMove={moveTo}
            onPointerUp={up}
            onPointerCancel={up}
            role="application"
            aria-label={`Page ${page}. Drag to draw a new box.`}
          >
            {onPage.map(({ b, i }) => (
              <div
                key={i}
                className={`${styles.hotBox} ${selected === i ? styles.hotBoxOn : ""}`}
                style={{ left: `${b.box.x}%`, top: `${b.box.y}%`, width: `${b.box.w}%`, height: `${b.box.h}%` }}
                onPointerDown={(e) => down(e, "move", i)}
                title={`${KINDS.find((k) => k.kind === b.kind)?.name}: ${summary(b)}`}
              >
                <span className={styles.hotKind}>{KINDS.find((k) => k.kind === b.kind)?.name}</span>
                {selected === i && <span className={styles.hotHandle} onPointerDown={(e) => down(e, "resize", i)} aria-label="Drag to resize" />}
              </div>
            ))}
            {drawing && <div className={`${styles.hotBox} ${styles.hotBoxDraw}`} style={{ left: `${drawing.x}%`, top: `${drawing.y}%`, width: `${drawing.w}%`, height: `${drawing.h}%` }} />}
          </div>
          <p className={styles.note} style={{ marginTop: 6 }}>
            Drag on the page to draw a new box. Tap a box to change it; drag it to move, drag its corner to resize.
          </p>
        </div>

        <div className={styles.sticky}>
          <div className={styles.panel}>
            <p className="label">{sel ? "the selected box" : "page " + page}</p>
            {sel && selected !== null ? (
              <>
                <div className={styles.kindPicker} role="radiogroup" aria-label="What it does">
                  {KINDS.map((k) => (
                    <button key={k.kind} type="button" aria-pressed={sel.kind === k.kind} onClick={() => change(selected, { kind: k.kind })}>
                      {k.name}
                    </button>
                  ))}
                </div>
                {sel.kind === "link" && (
                  <label className={styles.field}>
                    Goes to (a web address)
                    <input value={sel.href ?? ""} onChange={(e) => change(selected, { href: e.target.value.trim() })} placeholder="https://…" inputMode="url" />
                  </label>
                )}
                {sel.kind === "page" && (
                  <label className={styles.field}>
                    Goes to page
                    <input value={sel.to ?? ""} onChange={(e) => change(selected, { to: Number(e.target.value.replace(/\D/g, "")) || undefined })} inputMode="numeric" placeholder={`1 to ${row.pages.length}`} />
                  </label>
                )}
                {(sel.kind === "video" || sel.kind === "audio") && (
                  <div className={styles.field}>
                    {sel.kind === "video" ? "Video file (MP4)" : "Sound file (MP3)"}
                    <span className={styles.hint}>{sel.src ? `Now: ${summary(sel)}` : "No file yet."} Up to {MAX_MB}MB. It plays right on the page, inside the box.</span>
                    <label className={`${styles.button} ${styles.ghost}`} style={{ position: "relative", marginTop: 6 }}>
                      {sel.src ? "Choose a different file" : "Choose the file"}
                      <input type="file" accept={sel.kind === "video" ? "video/mp4,video/webm" : "audio/mpeg,audio/mp4,audio/x-m4a,audio/wav"} onChange={(e) => uploadMedia(selected, e.target.files?.[0], "src")} style={{ position: "absolute", inset: 0, opacity: 0 }} />
                    </label>
                    {sel.kind === "video" && (
                      <label className={styles.linkButton} style={{ position: "relative", display: "inline-block", marginTop: 8 }}>
                        {sel.poster ? "Change the still shown before it plays" : "Add a still shown before it plays (optional)"}
                        <input type="file" accept="image/*" onChange={(e) => uploadMedia(selected, e.target.files?.[0], "poster")} style={{ position: "absolute", inset: 0, opacity: 0 }} />
                      </label>
                    )}
                    {sel.kind === "audio" && (
                      <label className={styles.check}>
                        <input type="checkbox" checked={!!sel.overlay} onChange={(e) => change(selected, { overlay: e.target.checked })} />
                        Play from the page&apos;s own &quot;listen&quot; graphic (no round speaker button)
                      </label>
                    )}
                  </div>
                )}
                <label className={styles.field}>
                  Name (read out to screen readers)
                  <input value={sel.label} onChange={(e) => change(selected, { label: e.target.value })} maxLength={200} placeholder="e.g. The Future of the Antibiotic Crisis" />
                </label>
                <div className={styles.actions} style={{ marginTop: 0 }}>
                  <button type="button" className={styles.button} onClick={() => setSelected(null)}>
                    Done
                  </button>
                  <button type="button" className={`${styles.button} ${styles.danger}`} onClick={() => remove(selected)}>
                    Delete box
                  </button>
                </div>
              </>
            ) : (
              <p className={styles.note} style={{ marginTop: 8 }}>
                Draw a box on the page, or pick one below.
              </p>
            )}
            {upload && (
              <p className={styles.note} role="status">
                {upload}
              </p>
            )}
          </div>

          <div className={styles.panel} style={{ marginTop: 14 }}>
            <p className="label">on page {page} ({onPage.length})</p>
            <ul className={styles.boxList}>
              {onPage.map(({ b, i }) => (
                <li key={i} aria-current={selected === i}>
                  <button type="button" onClick={() => setSelected(i)}>
                    <em>{KINDS.find((k) => k.kind === b.kind)?.name}</em> {b.label || summary(b)}
                  </button>
                </li>
              ))}
              {onPage.length === 0 && <li className={styles.note}>Nothing on this page yet.</li>}
            </ul>
          </div>

          <div className={styles.saveBar}>
            <button type="button" className={styles.button} onClick={save} disabled={saving || !dirty}>
              {saving ? "Saving…" : dirty ? "Save all changes" : "Saved"}
            </button>
            <Link href={`/admin/issues/${row.id}/preview`} className={`${styles.button} ${styles.ghost}`}>
              Preview
            </Link>
          </div>
          {result?.message && (
            <p className={`${styles.message} ${result.ok ? styles.ok : styles.error}`} role="status">
              {result.message}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
