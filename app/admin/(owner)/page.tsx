import Link from "next/link";
import type { Metadata } from "next";
import { type LogRow, groupChanges } from "@/lib/admin/changes";
import { requireOwner } from "@/lib/admin/session";
import { supabaseForRequest } from "@/lib/supabase/server";
import styles from "../admin.module.css";

export const metadata: Metadata = { title: "Home" };

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Etc/GMT+6", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export default async function AdminHome() {
  const owner = await requireOwner();
  const supabase = await supabaseForRequest();
  const [{ count: hours }, { data: room }, { data: log }] = await Promise.all([
    supabase.from("office_hours").select("id", { count: "exact", head: true }),
    supabase.from("office_settings").select("room").maybeSingle(),
    supabase.from("change_log").select("id, at, who, table_name, action, row_id, before, after").order("id", { ascending: false }).limit(60),
  ]);

  const changes = groupChanges((log ?? []) as LogRow[]).slice(0, 6);
  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">admin {"//"} home</p>
          <h1>Hi, {owner.name.split(" ")[0]}</h1>
        </div>
      </div>
      <div className={styles.grid3}>
        <div className={styles.panel}>
          <p className="label">landing card</p>
          <h2>
            <Link href="/admin/landing-card">Edit the card →</Link>
          </h2>
          <p className={styles.note}>Events, the pitch meeting and the countdown.</p>
        </div>
        <div className={styles.panel}>
          <p className="label">issues</p>
          <h2>
            <Link href="/admin/issues">Issues →</Link>
          </h2>
          <p className={styles.note}>Upload a PDF, add links, videos and sound.</p>
        </div>
        <div className={styles.panel}>
          <p className="label">office hours</p>
          <h2>
            <Link href="/admin/office-hours">{hours ?? 0} times a week →</Link>
          </h2>
          <p className={styles.note}>Room {room?.room ?? "B231B"}</p>
        </div>
      </div>
      <div className={styles.panel} style={{ marginTop: 20 }}>
        <p className="label">
          recent changes {"//"} <Link href="/admin/changes">see all, and undo →</Link>
        </p>
        {changes.length > 0 ? (
          <ul className={styles.log}>
            {changes.map((c) => (
              <li key={c.id}>
                <time dateTime={c.at}>{when(c.at)}</time>
                {c.who === "system" || c.who === "setup" ? "Setup" : c.who} {c.text}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.note}>No changes yet.</p>
        )}
      </div>
    </>
  );
}
