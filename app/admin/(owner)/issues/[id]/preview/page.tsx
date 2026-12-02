import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Flipbook from "@/components/Flipbook";
import { requireOwner } from "@/lib/admin/session";
import { ISSUE_COLUMNS, type IssueRow } from "@/lib/issuesData";
import { supabaseForRequest } from "@/lib/supabase/server";
import reader from "@/app/issues/[id]/reader.module.css";
import styles from "../../../../admin.module.css";

export const metadata: Metadata = { title: "Preview" };

/** The issue in the real reader, drafts included; only owners can see this. */
export default async function PreviewIssuePage({ params }: PageProps<"/admin/issues/[id]/preview">) {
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
            <Link href={`/admin/issues/${row.id}`}>admin {"//"} issues {"//"} issue #{row.number}</Link> {"//"} preview
          </p>
          <h1>Preview</h1>
        </div>
        <span className={`${styles.pill} ${row.published ? styles.live : ""}`}>{row.published ? "published" : "draft: only owners can see this"}</span>
      </div>
      {row.pages.length ? (
        <div className={reader.reader} style={{ minHeight: "70vh" }}>
          <div className={reader.stage}>
            <Flipbook
              pages={row.pages}
              hotspots={row.hotspots}
              title={`Science Sphere Issue #${row.number}`}
              toolbarStart={
                <Link href={`/admin/issues/${row.id}/links`} className={reader.back}>
                  ← Back to editing
                </Link>
              }
            />
          </div>
        </div>
      ) : (
        <p className={styles.note}>Add the pages first.</p>
      )}
    </>
  );
}
