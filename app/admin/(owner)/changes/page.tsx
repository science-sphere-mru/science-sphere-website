import type { Metadata } from "next";
import { type LogRow, groupChanges } from "@/lib/admin/changes";
import { requireOwner } from "@/lib/admin/session";
import { supabaseForRequest } from "@/lib/supabase/server";
import ChangeList from "./ChangeList";
import styles from "../../admin.module.css";

export const metadata: Metadata = { title: "Change log" };

export default async function ChangesPage() {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const [{ data: log }, { data: people }] = await Promise.all([
    supabase.from("change_log").select("id, at, who, table_name, action, row_id, before, after").order("id", { ascending: false }).limit(400),
    supabase.from("admins").select("email, name"),
  ]);
  const names = Object.fromEntries((people ?? []).map((p) => [p.email, p.name]));
  // editors who changed their own card aren't on the People list; show their email
  const changes = groupChanges((log ?? []) as LogRow[]).map((c) => ({ ...c, who: c.who === "system" || c.who === "setup" ? "Setup" : (names[c.who] ?? c.who) }));
  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">admin {"//"} change log</p>
          <h1>Change log</h1>
        </div>
      </div>
      <p className={styles.note} style={{ marginBottom: 16 }}>
        Every change to the dashboard, newest first. Undo puts back how things were just before that change. If something was changed again
        later, undo the later change first.
      </p>
      <ChangeList changes={changes} />
    </>
  );
}
