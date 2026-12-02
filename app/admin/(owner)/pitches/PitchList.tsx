"use client";

import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { type PitchState, removePitch } from "./actions";
import styles from "../../admin.module.css";

export type ShownPitch = {
  id: string;
  when: string;
  name: string;
  email: string;
  program: string;
  year: string;
  type: string;
  subject: string;
  editor: string;
  formats: string;
  angle: string;
  why: string;
  files: { name: string; size: number; url: string | null }[];
  emailed: boolean;
};

type Order = "newest" | "oldest" | "name" | "pitch";
const orders: { id: Order; label: string }[] = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "name", label: "Name, A to Z" },
  { id: "pitch", label: "Pitch, A to Z" },
];
const byText = (a: string, b: string) => a.trim().localeCompare(b.trim(), "en", { sensitivity: "base", numeric: true });
/** lower case, without accents, so "José" is found by "jose" */
const plain = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const mb = (bytes: number) => (bytes < 100 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))}KB` : `${(bytes / 1024 / 1024).toFixed(1)}MB`);

export default function PitchList({ pitches }: { pitches: ShownPitch[] }) {
  const [result, setResult] = useState<PitchState | null>(null);
  const [busy, start] = useTransition();
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<Order>("newest");
  const q = useDeferredValue(query);

  // the list arrives newest first
  const shown = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    const list = pitches.filter((p) => {
      if (!words.length) return true;
      const all = plain([p.name, p.email, p.program, p.year, p.type, p.subject, p.editor, p.formats, p.angle, p.why, ...p.files.map((f) => f.name)].join(" "));
      return words.every((w) => all.includes(w));
    });
    if (order === "oldest") list.reverse();
    if (order === "name") list.sort((a, b) => byText(a.name, b.name));
    if (order === "pitch") list.sort((a, b) => byText(a.angle, b.angle));
    return list;
  }, [pitches, q, order]);

  if (!pitches.length)
    return (
      <div className={styles.panel}>
        <p className={styles.note}>No pitches yet. When someone sends one from the Pitch a Story page, it shows up here.</p>
      </div>
    );

  return (
    <>
      {result?.message && (
        <p className={`${styles.message} ${result.ok ? styles.ok : styles.error}`} role="status" style={{ margin: "0 0 14px" }}>
          {result.message}
        </p>
      )}
      <div className={styles.pitchTools}>
        <label className={styles.field}>
          Search
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, subject, words in the pitch…" />
        </label>
        <label className={styles.field}>
          Sort
          <select value={order} onChange={(e) => setOrder(e.target.value as Order)}>
            {orders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className={styles.note} role="status" style={{ margin: "0 0 12px" }}>
        {q.trim() ? `${shown.length} of ${pitches.length} pitches match` : `${pitches.length} ${pitches.length === 1 ? "pitch" : "pitches"}`}
      </p>
      {!shown.length && (
        <div className={styles.panel}>
          <p className={styles.note}>No pitches match that search.</p>
        </div>
      )}
      <div className={styles.pitchList}>
        {shown.map((p) => (
          <article key={p.id} id={`p-${p.id}`} className={styles.panel}>
            <p className="label">
              {p.when} {"//"} {p.type}
            </p>
            <h2>{p.name}</h2>
            {!p.emailed && <p className={styles.error}>This one didn&apos;t reach the inbox by email, so it&apos;s only here.</p>}
            <dl className={styles.pitchFacts}>
              <dt>Email</dt>
              <dd className={styles.breakAll}>{p.email}</dd>
              <dt>Program</dt>
              <dd>
                {p.program}, {p.year}
              </dd>
              <dt>Subject</dt>
              <dd>
                {p.subject}
                {p.editor && <span className={styles.note}> ({p.editor})</span>}
              </dd>
              <dt>Format</dt>
              <dd>{p.formats}</dd>
            </dl>
            <p className="label">the pitch</p>
            <p className={styles.pitchText}>{p.angle}</p>
            <p className="label">why science sphere</p>
            <p className={styles.pitchText}>{p.why}</p>
            {p.files.length > 0 && (
              <>
                <p className="label">files</p>
                <ul className={styles.pitchFiles}>
                  {p.files.map((f) => (
                    <li key={f.name}>
                      {f.url ? <a href={f.url}>{f.name}</a> : f.name} <span className={styles.note}>({mb(f.size)})</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className={styles.pitchButtons}>
              <a className={styles.button} href={`mailto:${p.email}?subject=${encodeURIComponent("Your Science Sphere pitch")}`}>
                Reply
              </a>
              <button
                type="button"
                className={`${styles.button} ${styles.danger}`}
                disabled={busy}
                onClick={() => {
                  if (!confirm(`Remove ${p.name}'s pitch${p.files.length ? " and its files" : ""} for good? This can't be undone.`)) return;
                  start(async () => setResult(await removePitch(p.id)));
                }}
              >
                Remove
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
