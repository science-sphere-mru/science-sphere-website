import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/admin/session";
import { ISSUE_COLUMNS, type IssueRow } from "@/lib/issuesData";
import { supabaseForRequest } from "@/lib/supabase/server";
import BasicsForm from "./BasicsForm";
import PagesTool from "./PagesTool";
import PublishPanel from "./PublishPanel";
import styles from "../../../admin.module.css";

export const metadata: Metadata = { title: "Edit an issue" };

export default async function EditIssuePage({ params }: PageProps<"/admin/issues/[id]">) {
  await requireOwner();
  const { id } = await params;
  const supabase = await supabaseForRequest();
  const { data } = await supabase.from("issues").select(ISSUE_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();
  const row = data as IssueRow;
  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">
            <Link href="/admin/issues">admin {"//"} issues</Link> {"//"} issue #{row.number}
          </p>
          <h1>Issue #{row.number}</h1>
        </div>
        <span className={`${styles.pill} ${row.published ? styles.live : ""}`}>{row.published ? "published" : "draft, not on the site yet"}</span>
      </div>
      <p className={`label ${styles.stepLine}`}>
        1 the basics · 2 the pages · <Link href={`/admin/issues/${row.id}/links`}>3 links, videos and sound</Link> · 4 preview and publish
      </p>
      <div className={styles.formGrid}>
        <BasicsForm key={`b-${row.id}`} row={row} />
        <PagesTool key={`p-${row.id}`} row={row} />
      </div>
      <PublishPanel row={row} />
    </>
  );
}
