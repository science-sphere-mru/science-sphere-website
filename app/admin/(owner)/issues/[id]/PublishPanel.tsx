"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { IssueRow } from "@/lib/issuesData";
import { type IssueState, setPublished } from "../actions";
import styles from "../../../admin.module.css";

export default function PublishPanel({ row }: { row: IssueRow }) {
  const [busy, start] = useTransition();
  const [result, setResult] = useState<IssueState | null>(null);
  const ready = row.pages.length > 0;
  return (
    <div className={styles.panel} style={{ marginTop: 24 }}>
      <p className="label">3 and 4 {"//"} links, videos and sound · preview and publish</p>
      <div className={styles.actions}>
        <Link href={`/admin/issues/${row.id}/links`} className={`${styles.button} ${styles.ghost}`} aria-disabled={!ready}>
          Links, videos and sound ({row.hotspots.length}) →
        </Link>
        {ready && (
          <Link href={`/admin/issues/${row.id}/preview`} className={`${styles.button} ${styles.ghost}`}>
            Preview in the reader
          </Link>
        )}
        {row.published ? (
          <button type="button" className={`${styles.button} ${styles.ghost}`} disabled={busy} onClick={() => start(async () => setResult(await setPublished(row.id, false)))}>
            Unpublish
          </button>
        ) : (
          <button type="button" className={styles.button} disabled={busy || !ready} onClick={() => start(async () => setResult(await setPublished(row.id, true)))}>
            {busy ? "Publishing…" : "Publish"}
          </button>
        )}
      </div>
      {!ready && <p className={styles.note} style={{ marginTop: 10 }}>Add the pages first (step 2).</p>}
      {result?.message && (
        <p className={`${styles.message} ${result.ok ? styles.ok : styles.error}`} role="status">
          {result.message}
        </p>
      )}
    </div>
  );
}
