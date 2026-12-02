"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { IssueRow } from "@/lib/issuesData";
import { type IssueState, importBuiltIn, removeIssue, setPublished } from "./actions";
import styles from "../../admin.module.css";

export default function IssueList({ rows, missing }: { rows: IssueRow[]; missing: number[] }) {
  const [busy, start] = useTransition();
  const [result, setResult] = useState<IssueState | null>(null);
  const run = (job: () => Promise<IssueState>) => start(async () => setResult(await job()));

  return (
    <>
      {missing.length > 0 && (
        <div className={styles.panel} style={{ marginBottom: 18 }}>
          <p className="label">one-time setup</p>
          <p style={{ margin: "8px 0 12px" }}>
            Issues {missing.join(", ")} are still built into the website. Bring them in to edit their links, videos and details here.
            Their pages and links stay exactly as they are.
          </p>
          <button type="button" className={styles.button} disabled={busy} onClick={() => run(importBuiltIn)}>
            {busy ? "Bringing them in…" : `Bring in Issue${missing.length > 1 ? "s" : ""} ${missing.join(", ")}`}
          </button>
        </div>
      )}
      {result?.message && (
        <p className={`${styles.message} ${result.ok ? styles.ok : styles.error}`} role="status" style={{ marginBottom: 12 }}>
          {result.message}
        </p>
      )}
      {rows.length === 0 ? (
        <p className={styles.note}>No issues in the dashboard yet.</p>
      ) : (
        <ul className={styles.issueList}>
          {rows.map((r) => (
            <li key={r.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={r.cover_url || r.pages[0] || "/team/placeholder.svg"} alt="" style={r.pages.length ? {} : { opacity: 0.35 }} />
              <div>
                <strong>
                  Issue #{r.number} {r.season && `· ${r.season}`}{" "}
                  <span className={`${styles.pill} ${r.published ? styles.live : ""}`} style={{ marginTop: 0 }}>
                    {r.published ? "published" : "draft"}
                  </span>
                </strong>
                <span className={styles.note}>
                  {r.pages.length ? `${r.pages.length} pages · ${r.hotspots.length} links, videos and sounds` : "pages not uploaded yet"}
                </span>
              </div>
              <span className={styles.rowActions}>
                <Link href={`/admin/issues/${r.id}`} className={styles.linkButton}>
                  Edit
                </Link>
                {r.pages.length > 0 && (
                  <Link href={`/admin/issues/${r.id}/preview`} className={styles.linkButton}>
                    Preview
                  </Link>
                )}
                {r.published ? (
                  <button type="button" className={styles.linkButton} disabled={busy} onClick={() => confirm(`Take Issue #${r.number} off the site? It stays here as a draft.`) && run(() => setPublished(r.id, false))}>
                    Unpublish
                  </button>
                ) : (
                  <button type="button" className={styles.linkButton} disabled={busy} onClick={() => confirm(`Remove the Issue #${r.number} draft? (Undo in the Change log can bring it back.)`) && run(() => removeIssue(r.id))}>
                    Remove
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className={styles.note} style={{ marginTop: 14 }}>
        The newest three published issues show on the landing page; every published issue is on the Issues page.
      </p>
    </>
  );
}
