"use client";

import { useActionState, useState } from "react";
import IdCard from "@/components/IdCard";
import type { Member } from "@/lib/team";
import type { TeamRow } from "@/lib/teamData";
import { type CardState, saveCard } from "./actions";
import PhotoTool from "./PhotoTool";
import styles from "../admin.module.css";

/** A list of short words you add one at a time and remove with ×. */
function Tags({ label, values, onChange, placeholder, max }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder: string; max: number }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && values.length < max && !values.includes(v)) onChange([...values, v]);
    setDraft("");
  };
  return (
    <div className={styles.field}>
      {label}
      <div className={styles.tags}>
        {values.map((v) => (
          <span key={v} className={styles.tag}>
            {v}
            <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remove ${v}`}>
              ×
            </button>
          </span>
        ))}
        {values.length < max && (
          <span className={styles.tagAdd}>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
              placeholder={placeholder}
              aria-label={`Add to ${label}`}
            />
            <button type="button" onClick={add}>
              + add
            </button>
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * One Team card: its words, live previews of the Team page and the ID card,
 * and the photo tool. Owners also see the sign-in email and show/hide.
 */
export default function CardEditor({ row, owner }: { row: TeamRow; owner: boolean }) {
  const [name, setName] = useState(row.name);
  const [role, setRole] = useState(row.role_line);
  const [expertise, setExpertise] = useState(row.expertise);
  const [degree, setDegree] = useState(row.degree);
  const [bio, setBio] = useState<[string, string][]>(row.bio.length ? row.bio : [["", ""]]);
  const [email, setEmail] = useState(row.email ?? "");
  const [visible, setVisible] = useState(row.visible);
  const [state, save, saving] = useActionState<CardState, FormData>(saveCard, { ok: false, message: "" });

  // the card as it will look, from what's typed in
  const preview: Member = {
    id: `preview-${row.id}`,
    name: name || "Name",
    role: role || "role.",
    expertise: expertise.length ? expertise : ["expertise"],
    degree,
    bio: bio.filter(([l, v]) => l && v).map(([l, v]) => [l.toUpperCase(), v]),
    idNumber: row.id_number,
    serial: row.serial,
    photo: row.photo_url || "/team/placeholder.svg",
    cardPhoto: row.card_photo_url || "/team/placeholder.svg",
    side: "left",
    faceAspect: row.face_aspect,
    faceScale: row.face_scale,
  };
  const expertiseLine = preview.expertise.join(" | ") + (preview.expertise[preview.expertise.length - 1].endsWith(".") ? "" : ".");

  return (
    <>
      <div className={styles.formGrid}>
        <form action={save}>
          <input type="hidden" name="id" value={row.id} />
          <input type="hidden" name="expertise" value={JSON.stringify(expertise)} />
          <input type="hidden" name="degree" value={JSON.stringify(degree)} />
          <input type="hidden" name="bio" value={JSON.stringify(bio)} />
          <label className={styles.field}>
            Name
            <input name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
          </label>
          <label className={styles.field}>
            Role line
            <input name="role" value={role} onChange={(e) => setRole(e.target.value)} maxLength={80} placeholder="editor. writer. designer." />
            <span className={styles.hint}>Short and lowercase, ending in a full stop, like the others.</span>
          </label>
          <Tags label="Expertise" values={expertise} onChange={setExpertise} placeholder="e.g. physics" max={8} />
          <Tags label="Degree (one per line)" values={degree} onChange={setDegree} placeholder="e.g. BSc in Chemistry" max={4} />

          <div className={styles.field}>
            Back of the ID card (label, then entry)
            {bio.map(([l, v], i) => (
              <div key={i} className={styles.bioRow}>
                <input
                  className={styles.mono}
                  value={l}
                  onChange={(e) => setBio((b) => b.map((r, j) => (j === i ? [e.target.value.toUpperCase(), r[1]] : r)))}
                  maxLength={30}
                  placeholder="LABEL"
                  aria-label={`Line ${i + 1} label`}
                />
                <input
                  value={v}
                  onChange={(e) => setBio((b) => b.map((r, j) => (j === i ? [r[0], e.target.value] : r)))}
                  maxLength={120}
                  placeholder="What it says"
                  aria-label={`Line ${i + 1} entry`}
                />
                <button type="button" className={styles.linkButton} onClick={() => setBio((b) => b.filter((_, j) => j !== i))}>
                  remove
                </button>
              </div>
            ))}
            {bio.length < 8 && (
              <button type="button" className={styles.linkButton} style={{ marginTop: 8 }} onClick={() => setBio((b) => [...b, ["", ""]])}>
                + add a line
              </button>
            )}
          </div>

          {owner && (
            <fieldset className={styles.fieldset}>
              <legend>Owners only</legend>
              <label className={styles.field}>
                Sign-in email (so they can edit this card)
                <input name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} />
                <span className={styles.hint}>They sign in at sciencesphere.ca/admin and can only change their own card. Leave empty if they don&apos;t need to.</span>
              </label>
              <label className={styles.check}>
                <input type="checkbox" name="visible" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
                Show on the Team page
              </label>
              <p className={styles.note}>
                ID number {row.id_number} and serial {row.serial} were made automatically.
              </p>
            </fieldset>
          )}

          <div className={styles.actions}>
            <button className={styles.button} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
          {state.message && (
            <p className={`${styles.message} ${state.ok ? styles.ok : styles.error}`} role="status">
              {state.message}
            </p>
          )}
        </form>

        <div className={styles.sticky}>
          <p className={`label ${styles.previewLabel}`}>on the team page</p>
          <div className={styles.teamRowPreview}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.photo} alt="" />
            <div>
              <p className={styles.teamRowName}>{preview.name}</p>
              <p className={styles.teamRowRole}>{preview.role}</p>
              <p className={styles.teamRowExpertise}>{expertiseLine}</p>
            </div>
          </div>
          <p className={`label ${styles.previewLabel}`} style={{ marginTop: 18 }}>
            the id card (tap to turn over)
          </p>
          <div className={styles.idPreview}>
            <IdCard m={preview} />
          </div>
        </div>
      </div>

      <PhotoTool id={row.id} />
    </>
  );
}
