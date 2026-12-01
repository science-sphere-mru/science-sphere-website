"use client";

import { useState, useTransition } from "react";
import type { Change } from "@/lib/admin/changes";
import { undoChange } from "./actions";
import styles from "../../admin.module.css";

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Etc/GMT+6", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export default function ChangeList({ changes }: { changes: Change[] }) {
  const [busy, start] = useTransition();
  const [result, setResult] = useState<{ id: number; ok: boolean; message: string } | null>(null);
  if (changes.length === 0) return <p className={styles.note}>No changes yet.</p>;
  return (
    <ul className={styles.changeList}>
      {changes.map((c) => (
        <li key={c.id}>
          <time dateTime={c.at}>{when(c.at)}</time>
          <span>
            <strong>{c.who}</strong> {c.text}
            {result?.id === c.id && (
              <span className={`${styles.changeResult} ${result.ok ? styles.ok : styles.error}`} role="status">
                {result.message}
              </span>
            )}
          </span>
          {c.undoable ? (
            <button
              type="button"
              className={styles.linkButton}
              disabled={busy}
              onClick={() => {
                if (confirm(`Undo this change?\n\n${c.who} ${c.text}`)) start(async () => setResult({ id: c.id, ...(await undoChange(c.id)) }));
              }}
            >
              Undo
            </button>
          ) : (
            <span />
          )}
        </li>
      ))}
    </ul>
  );
}
