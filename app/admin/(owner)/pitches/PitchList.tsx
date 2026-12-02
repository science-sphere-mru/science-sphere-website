"use client";

import { useState, useTransition } from "react";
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

const mb = (bytes: number) => (bytes < 100 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))}KB` : `${(bytes / 1024 / 1024).toFixed(1)}MB`);

export default function PitchList({ pitches }: { pitches: ShownPitch[] }) {
  const [result, setResult] = useState<PitchState | null>(null);
  const [busy, start] = useTransition();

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
      <div className={styles.pitchList}>
        {pitches.map((p) => (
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
