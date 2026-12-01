import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/admin/session";
import { TEAM_COLUMNS, type TeamRow } from "@/lib/teamData";
import { supabaseForRequest } from "@/lib/supabase/server";
import CardEditor from "../../../team-editor/CardEditor";
import styles from "../../../admin.module.css";

export const metadata: Metadata = { title: "Edit a card" };

export default async function EditCardPage({ params }: PageProps<"/admin/team/[id]">) {
  await requireOwner();
  const { id } = await params;
  const supabase = await supabaseForRequest();
  const { data } = await supabase.from("team_members").select(TEAM_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();
  const row = data as TeamRow;
  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">
            <Link href="/admin/team">admin {"//"} team</Link> {"//"} edit
          </p>
          <h1>{row.name.split(" ")[0]}&apos;s card</h1>
        </div>
      </div>
      <CardEditor key={row.id} row={row} owner />
    </>
  );
}
