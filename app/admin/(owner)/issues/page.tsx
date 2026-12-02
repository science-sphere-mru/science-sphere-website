import type { Metadata } from "next";
import { requireOwner } from "@/lib/admin/session";
import { ISSUE_COLUMNS, type IssueRow, builtInRows } from "@/lib/issuesData";
import { supabaseForRequest } from "@/lib/supabase/server";
import { createIssue } from "./actions";
import IssueList from "./IssueList";
import styles from "../../admin.module.css";

export const metadata: Metadata = { title: "Issues" };

export default async function IssuesAdminPage() {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const { data, error } = await supabase.from("issues").select(ISSUE_COLUMNS).order("number", { ascending: false });
  const rows = (data ?? []) as IssueRow[];
  const missing = builtInRows().filter((b) => !rows.some((r) => r.id === b.id)).map((b) => b.number);
  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">admin {"//"} issues</p>
          <h1>Issues</h1>
        </div>
        <form action={createIssue}>
          <button className={styles.button}>+ New issue</button>
        </form>
      </div>
      {error ? (
        <p className={styles.error}>The issues couldn&apos;t be loaded. Has part 7 of the database setup been run?</p>
      ) : (
        <IssueList rows={rows} missing={missing} />
      )}
    </>
  );
}
