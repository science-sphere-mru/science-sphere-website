import type { Metadata } from "next";
import { requireOwner } from "@/lib/admin/session";
import { supabaseForRequest } from "@/lib/supabase/server";
import styles from "../admin.module.css";

export const metadata: Metadata = { title: "Home" };

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Etc/GMT+6", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

const tableNames: Record<string, string> = {
  admins: "the people list",
  landing_cards: "the landing card",
  office_hours: "office hours",
  office_settings: "the office",
};

export default async function AdminHome() {
  const owner = await requireOwner();
  const supabase = await supabaseForRequest();
  const [{ count: hours }, { data: room }, { data: log }] = await Promise.all([
    supabase.from("office_hours").select("id", { count: "exact", head: true }),
    supabase.from("office_settings").select("room").maybeSingle(),
    supabase.from("change_log").select("id, at, who, table_name, action").order("id", { ascending: false }).limit(8),
  ]);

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
            <a href="/admin/landing-card">Edit the card →</a>
          </h2>
          <p className={styles.note}>Events, the pitch meeting and the countdown.</p>
        </div>
        <div className={styles.panel}>
          <p className="label">issues</p>
          <h2>Soon</h2>
          <p className={styles.note}>Upload a PDF, add links, videos and sound.</p>
        </div>
        <div className={styles.panel}>
          <p className="label">office hours</p>
          <h2>
            <a href="/admin/office-hours">{hours ?? 0} times a week →</a>
          </h2>
          <p className={styles.note}>Room {room?.room ?? "B231B"}</p>
        </div>
      </div>
      <div className={styles.panel} style={{ marginTop: 20 }}>
        <p className="label">recent changes</p>
        {log && log.length > 0 ? (
          <ul className={styles.log}>
            {log.map((l) => (
              <li key={l.id}>
                <time dateTime={l.at}>{when(l.at)}</time>
                {l.who === "system" ? "Setup" : l.who} {l.action === "insert" ? "added to" : l.action === "delete" ? "removed from" : "changed"}{" "}
                {tableNames[l.table_name] ?? l.table_name}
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
