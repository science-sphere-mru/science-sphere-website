import type { Metadata } from "next";
import { requireMember } from "@/lib/admin/session";
import { TEAM_COLUMNS, type TeamRow } from "@/lib/teamData";
import { supabaseForRequest } from "@/lib/supabase/server";
import CardEditor from "../team-editor/CardEditor";
import styles from "../admin.module.css";

export const metadata: Metadata = { title: "My card" };

export default async function MyCardPage() {
  const me = await requireMember();
  const supabase = await supabaseForRequest();
  // the database rules only ever give an editor their own card
  const { data } = await supabase.from("team_members").select(TEAM_COLUMNS).eq("id", me.memberId).maybeSingle();
  if (!data) return <p className={styles.error}>Your card couldn&apos;t be found. Ask Qanita or Sarah.</p>;
  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">admin {"//"} my card</p>
          <h1>My card</h1>
        </div>
      </div>
      <p className={styles.note} style={{ marginBottom: 18 }}>
        This is your card on the Team page. Changes show on the site as soon as you save. You can only see and change your own card.
      </p>
      <CardEditor row={data as TeamRow} owner={false} />
    </>
  );
}
