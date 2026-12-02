import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/admin/session";
import { ISSUE_COLUMNS, type IssueRow } from "@/lib/issuesData";
import { supabaseForRequest } from "@/lib/supabase/server";
import BoxEditor from "./BoxEditor";
import styles from "../../../../admin.module.css";

export const metadata: Metadata = { title: "Links, videos and sound" };

export default async function IssueLinksPage({ params }: PageProps<"/admin/issues/[id]/links">) {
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
            <Link href={`/admin/issues/${row.id}`}>admin {"//"} issues {"//"} issue #{row.number}</Link> {"//"} links, videos and sound
          </p>
          <h1>Issue #{row.number}</h1>
        </div>
      </div>
      {row.pages.length ? <BoxEditor key={row.id} row={row} /> : <p className={styles.note}>Add the pages first (step 2).</p>}
    </>
  );
}
