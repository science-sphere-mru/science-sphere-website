import type { Metadata } from "next";
import { requireOwner } from "@/lib/admin/session";
import { TEAM_COLUMNS, type TeamRow } from "@/lib/teamData";
import { supabaseForRequest } from "@/lib/supabase/server";
import { addMember } from "../../team-editor/actions";
import TeamList from "./TeamList";
import styles from "../../admin.module.css";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const { data, error } = await supabase.from("team_members").select(TEAM_COLUMNS).order("position");
  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">admin {"//"} team</p>
          <h1>Team</h1>
        </div>
      </div>
      {error ? (
        <p className={styles.error}>The team couldn&apos;t be loaded. Has part 5 of the database setup been run?</p>
      ) : (
        <TeamList rows={(data ?? []) as TeamRow[]} />
      )}
      <form action={addMember} className={styles.panel} style={{ marginTop: 20 }}>
        <p className="label">add a team member</p>
        <div className={styles.row2}>
          <label className={styles.field}>
            Name
            <input name="name" maxLength={80} required />
          </label>
        </div>
        <button className={styles.button}>+ Add and open their card</button>
        <p className={styles.note} style={{ marginTop: 10 }}>New cards stay hidden until you tick &quot;Show on the Team page&quot;.</p>
      </form>
    </>
  );
}
