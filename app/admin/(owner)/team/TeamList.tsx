"use client";

import Link from "next/link";
import { useTransition } from "react";
import type { TeamRow } from "@/lib/teamData";
import { moveMember, removeMember, setVisible } from "../../team-editor/actions";
import styles from "../../admin.module.css";

export default function TeamList({ rows }: { rows: TeamRow[] }) {
  const [busy, start] = useTransition();
  return (
    <>
      <p className={styles.note} style={{ marginBottom: 14 }}>
        The order here is the order on the Team page. Use the arrows to move someone. Faces alternate left and right by themselves.
      </p>
      <ul className={styles.memberList}>
        {rows.map((r, i) => (
          <li key={r.id} className={r.visible ? "" : styles.hiddenMember}>
            <span className={styles.moveButtons}>
              <button type="button" disabled={busy || i === 0} onClick={() => start(() => moveMember(r.id, -1))} aria-label={`Move ${r.name} up`}>
                ↑
              </button>
              <button type="button" disabled={busy || i === rows.length - 1} onClick={() => start(() => moveMember(r.id, 1))} aria-label={`Move ${r.name} down`}>
                ↓
              </button>
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={r.photo_url || "/team/placeholder.svg"} alt="" />
            <div>
              <strong>{r.name}</strong>
              <span className={styles.note}>
                {r.visible ? r.role_line || "no role yet" : "hidden: not on the Team page"} ·{" "}
                {r.email ? `edits their own card as ${r.email}` : "no sign-in email"}
              </span>
            </div>
            <span className={styles.rowActions}>
              <Link href={`/admin/team/${r.id}`} className={styles.linkButton}>
                Edit card
              </Link>
              <button type="button" className={styles.linkButton} disabled={busy} onClick={() => start(() => setVisible(r.id, !r.visible))}>
                {r.visible ? "Hide" : "Show"}
              </button>
              <button
                type="button"
                className={styles.linkButton}
                disabled={busy}
                onClick={() => {
                  if (confirm(`Remove ${r.name}'s card from the Team page? (You can bring it back with Undo in the Change log.)`)) start(() => removeMember(r.id));
                }}
              >
                Remove
              </button>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
