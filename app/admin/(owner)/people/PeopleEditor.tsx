"use client";

import { useActionState, useState, useTransition } from "react";
import { type PeopleState, addOwner, removeOwner, renameOwner } from "./actions";
import styles from "../../admin.module.css";

export type Person = { email: string; name: string; protected: boolean; lastSignIn: string | null; isMe: boolean };

const when = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-CA", { timeZone: "Etc/GMT+6", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso)) : "not yet";

export default function PeopleEditor({ people }: { people: Person[] }) {
  const [added, add, adding] = useActionState<PeopleState, FormData>(addOwner, { ok: false, message: "" });
  const [result, setResult] = useState<PeopleState | null>(null);
  const [busy, start] = useTransition();
  const run = (job: () => Promise<PeopleState>) => start(async () => setResult(await job()));

  return (
    <>
      <div className={styles.panel}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Last signed in</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.email}>
                <td>
                  {p.name}
                  {p.isMe && <span className={styles.note}> (you)</span>}
                </td>
                <td className={styles.breakAll}>{p.email}</td>
                <td>
                  <span className={styles.phoneLabel}>last signed in: </span>
                  {when(p.lastSignIn)}
                </td>
                <td className={styles.rowActions}>
                  <button
                    type="button"
                    className={styles.linkButton}
                    disabled={busy}
                    onClick={() => {
                      const name = prompt(`New name for ${p.email}:`, p.name);
                      if (name !== null) run(() => renameOwner(p.email, name));
                    }}
                  >
                    Rename
                  </button>
                  {p.protected ? (
                    <span className={styles.note}>can&apos;t be removed</span>
                  ) : p.isMe ? null : (
                    <button
                      type="button"
                      className={styles.linkButton}
                      disabled={busy}
                      onClick={() => {
                        if (confirm(`Remove ${p.name} (${p.email})? They'll lose access straight away.`)) run(() => removeOwner(p.email));
                      }}
                    >
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {result?.message && (
          <p className={`${styles.message} ${result.ok ? styles.ok : styles.error}`} role="status">
            {result.message}
          </p>
        )}
        <p className={styles.note} style={{ marginTop: 14 }}>
          Everyone here is an owner: they can change everything in the dashboard, including this list. The magazine account
          can&apos;t be removed, and nobody can remove themselves.
        </p>
      </div>

      <form action={add} className={styles.panel} style={{ marginTop: 20 }}>
        <p className="label">add someone</p>
        <div className={styles.row2}>
          <label className={styles.field}>
            Name
            <input name="name" maxLength={80} required />
          </label>
          <label className={styles.field}>
            Email they&apos;ll sign in with
            <input name="email" type="email" maxLength={200} required />
          </label>
        </div>
        <button className={styles.button} disabled={adding}>
          {adding ? "Adding…" : "+ Add as owner"}
        </button>
        {added.message && (
          <p className={`${styles.message} ${added.ok ? styles.ok : styles.error}`} role="status">
            {added.message}
          </p>
        )}
      </form>
    </>
  );
}
