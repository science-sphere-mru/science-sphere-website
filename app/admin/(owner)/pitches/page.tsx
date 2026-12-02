import type { Metadata } from "next";
import { requireOwner } from "@/lib/admin/session";
import { type PitchFields, pitchLabels } from "@/lib/pitch";
import { supabaseForRequest } from "@/lib/supabase/server";
import PitchList, { type ShownPitch } from "./PitchList";
import styles from "../../admin.module.css";

export const metadata: Metadata = { title: "Pitches" };

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Etc/GMT+6", weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export default async function PitchesPage() {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const { data, error } = await supabase
    .from("pitches")
    .select("id, created_at, name, email, program, year, story_type, story_type_other, subject, subject_other, formats, angle, why, files, emailed")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) console.error("pitches: couldn't load:", error.code, error.message);

  const pitches: ShownPitch[] = [];
  for (const r of data ?? []) {
    const fields: PitchFields = {
      name: r.name, email: r.email, program: r.program, year: r.year, type: r.story_type, typeOther: r.story_type_other,
      subject: r.subject, subjectOther: r.subject_other, formats: r.formats ?? [], angle: r.angle, why: r.why,
    };
    const l = pitchLabels(fields);
    // download links for the files, made fresh each time the page opens (they work for an hour)
    const files = [];
    for (const f of (r.files ?? []) as { name: string; path: string; size: number }[]) {
      const { data: link } = await supabase.storage.from("pitch-files").createSignedUrl(f.path, 60 * 60, { download: f.name });
      files.push({ name: f.name, size: f.size, url: link?.signedUrl ?? null });
    }
    pitches.push({
      id: r.id, when: when(r.created_at), name: r.name, email: r.email, program: r.program, year: r.year,
      type: l.type, subject: l.subject, editor: l.editor?.name ?? "", formats: (r.formats ?? []).join(", "),
      angle: r.angle, why: r.why, files, emailed: r.emailed,
    });
  }

  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">admin {"//"} pitches</p>
          <h1>Pitches</h1>
        </div>
      </div>
      <p className={styles.note} style={{ marginBottom: 16 }}>
        Every pitch sent from the website, newest first. Each one is also emailed to the magazine inbox.
      </p>
      {error ? (
        <div className={styles.panel}>
          <p className={styles.error}>Pitches couldn&apos;t be loaded. Has part 8 of the database setup been run?</p>
        </div>
      ) : (
        <PitchList pitches={pitches} />
      )}
    </>
  );
}
