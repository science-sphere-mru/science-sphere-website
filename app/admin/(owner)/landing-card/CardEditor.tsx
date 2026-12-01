"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import CardContent from "@/components/landing/CardContent";
import landing from "@/components/landing/Landing.module.css";
import {
  type CardKind,
  type LandingCard,
  autoTopLine,
  dayText,
  fromCalgary,
  kindNames,
  morningAfter,
  pickCard,
  timeText,
  toCalgary,
} from "@/lib/landingCard";
import { type SaveState, removeCard, saveCard } from "./actions";
import styles from "../../admin.module.css";

/** The Google Form for pitch meeting RSVPs (it was on the landing card before the dashboard). */
const PITCH_MEETING_RSVP = "https://docs.google.com/forms/d/e/1FAIpQLSeHHW4etXCPN2n-ZZVN5-XTtHgYPumRUH_0HvPG-cJBlsR-Bw/viewform";

type Fields = {
  id: string;
  kind: CardKind;
  topLine: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  blurb: string;
  countdown: boolean;
  b1label: string;
  b1url: string;
  b2label: string;
  b2url: string;
  showFromDate: string;
  showFromTime: string;
  showUntilDate: string;
  showUntilTime: string;
};

/** What a new card of each kind starts with. */
function preset(kind: CardKind): Fields {
  const base: Fields = {
    id: "", kind, topLine: "", title: "", date: "", startTime: "", endTime: "", location: "", blurb: "", countdown: false,
    b1label: "", b1url: "", b2label: "Pitch a story →", b2url: "/pitch", showFromDate: "", showFromTime: "", showUntilDate: "", showUntilTime: "",
  };
  if (kind === "pitch_meeting") return { ...base, title: "This month's pitch meeting", location: "B231B", b1label: "RSVP ↗", b1url: PITCH_MEETING_RSVP };
  if (kind === "event") return { ...base, countdown: true, b1label: "RSVP ↗" };
  return { ...base, b1label: "Pitch a story →", b1url: "/pitch", b2label: "", b2url: "" };
}

function fieldsOf(c: LandingCard): Fields {
  const start = toCalgary(c.startsAt);
  const from = toCalgary(c.showFrom);
  const until = toCalgary(c.showUntil);
  return {
    id: c.id, kind: c.kind, topLine: c.topLine, title: c.title, date: start.date, startTime: start.time, endTime: toCalgary(c.endsAt).time,
    location: c.location, blurb: c.blurb, countdown: c.countdown,
    b1label: c.buttons[0]?.label ?? "", b1url: c.buttons[0]?.url ?? "", b2label: c.buttons[1]?.label ?? "", b2url: c.buttons[1]?.url ?? "",
    showFromDate: from.date, showFromTime: from.time, showUntilDate: until.date, showUntilTime: until.time,
  };
}

/** The card as it would look on the site, from what's typed in. */
function cardOf(f: Fields): LandingCard {
  const startsAt = f.date && f.startTime ? fromCalgary(f.date, f.startTime) : null;
  const endsAt = f.date && f.endTime ? fromCalgary(f.date, f.endTime) : null;
  return {
    id: f.id || "new", kind: f.kind, title: f.title || "Title", topLine: f.topLine || autoTopLine(f.kind, startsAt),
    startsAt, endsAt, location: f.location, blurb: f.blurb, countdown: f.countdown && Boolean(startsAt),
    buttons: [{ label: f.b1label, url: f.b1url }, { label: f.b2label, url: f.b2url }].filter((b) => b.label && b.url),
    showFrom: "", showUntil: null, status: "draft",
  };
}

const when = (iso: string) => `${dayText(iso)}, ${timeText(iso, null)}`;

export default function CardEditor({ cards, loadedAt }: { cards: LandingCard[]; loadedAt: number }) {
  const [f, setF] = useState<Fields>(() => preset("event"));
  const [now, setNow] = useState(loadedAt);
  const [state, save, saving] = useActionState<SaveState, FormData>(saveCard, { ok: false, message: "", id: "" });
  const [removing, startRemoving] = useTransition();
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  // once a new card is saved, keep editing that card (not make another)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follows the save's result
    if (state.ok && state.id) setF((old) => (old.id ? old : { ...old, id: state.id }));
  }, [state]);

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => setF((old) => ({ ...old, [key]: value }));
  const preview = cardOf(f);
  const showing = pickCard(cards, now);
  const autoUntil = preview.startsAt ? morningAfter((preview.endsAt ?? preview.startsAt)!) : null;
  const editingId = f.id;

  return (
    <>
      <div className={styles.panel} style={{ marginBottom: 24 }}>
        <p className="label">on the site right now</p>
        <h2>{showing.id === "default" ? "Pitch a story (the default card)" : showing.title}</h2>
        {cards.length > 0 && (
          <ul className={styles.cardList} style={{ marginTop: 12, marginBottom: 0 }}>
            {cards.map((c) => (
              <li key={c.id}>
                <strong>{c.title}</strong>
                <span className={`${styles.pill} ${c.status === "live" ? styles.live : ""}`} style={{ marginTop: 0 }}>
                  {c.status === "live" ? (c.id === showing.id ? "showing now" : "live") : "draft"}
                </span>
                <span className={styles.note}>
                  {kindNames[c.kind]}
                  {c.startsAt ? ` · ${when(c.startsAt)}` : ""}
                  {c.showUntil ? ` · until ${when(c.showUntil)}` : ""}
                </span>
                <button type="button" className={styles.linkButton} onClick={() => setF(fieldsOf(c))}>
                  Edit
                </button>
                <button
                  type="button"
                  className={styles.linkButton}
                  disabled={removing}
                  onClick={() => {
                    if (confirm(`Remove "${c.title}" for good?`)) startRemoving(() => removeCard(c.id));
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className={styles.note} style={{ marginTop: 12 }}>
          When nothing is scheduled, the site shows the default Pitch a story card.
        </p>
      </div>

      <div className={styles.formGrid}>
        <form action={save}>
          <input type="hidden" name="id" value={editingId} />
          <p className="label">{editingId ? "editing a card" : "a new card"}</p>
          <div className={styles.field}>
            What kind of card
            <div className={styles.seg} role="radiogroup">
              {(["pitch_meeting", "event", "announcement"] as CardKind[]).map((k) => (
                <label key={k}>
                  <input
                    type="radio"
                    name="kind"
                    value={k}
                    checked={f.kind === k}
                    onChange={() => (editingId ? set("kind", k) : setF(preset(k)))}
                  />
                  {kindNames[k]}
                </label>
              ))}
            </div>
          </div>
          <label className={styles.field}>
            Title
            <input name="title" value={f.title} onChange={(e) => set("title", e.target.value)} maxLength={80} required />
          </label>
          <label className={styles.field}>
            Small top line
            <input name="topLine" value={f.topLine} onChange={(e) => set("topLine", e.target.value)} maxLength={80} placeholder={autoTopLine(f.kind, preview.startsAt)} />
            <span className={styles.hint}>Leave it empty and it fills itself in, like the grey text.</span>
          </label>
          <div className={styles.row3}>
            <label className={styles.field}>
              Date
              <input type="date" name="date" value={f.date} onChange={(e) => set("date", e.target.value)} />
            </label>
            <label className={styles.field}>
              Starts
              <input type="time" name="startTime" value={f.startTime} onChange={(e) => set("startTime", e.target.value)} />
            </label>
            <label className={styles.field}>
              Ends (optional)
              <input type="time" name="endTime" value={f.endTime} onChange={(e) => set("endTime", e.target.value)} />
            </label>
          </div>
          <label className={styles.field}>
            Where
            <input name="location" value={f.location} onChange={(e) => set("location", e.target.value)} maxLength={120} />
          </label>
          <label className={styles.field}>
            A short line (optional)
            <textarea name="blurb" value={f.blurb} onChange={(e) => set("blurb", e.target.value)} maxLength={300} />
          </label>
          <label className={styles.check}>
            <input type="checkbox" name="countdown" checked={f.countdown} onChange={(e) => set("countdown", e.target.checked)} />
            Show a countdown to the start
          </label>

          <fieldset className={styles.fieldset}>
            <legend>Buttons</legend>
            {([1, 2] as const).map((n) => (
              <div className={styles.row2} key={n}>
                <label className={styles.field}>
                  {n === 1 ? "Main button" : "Second button"}: words
                  <input name={`b${n}label`} value={f[`b${n}label`]} onChange={(e) => set(`b${n}label`, e.target.value)} maxLength={40} />
                </label>
                <label className={styles.field}>
                  Goes to
                  <input name={`b${n}url`} value={f[`b${n}url`]} onChange={(e) => set(`b${n}url`, e.target.value)} placeholder="https://… or /pitch" />
                </label>
              </div>
            ))}
            <p className={styles.note}>Leave a button&apos;s boxes empty to hide it.</p>
          </fieldset>

          <fieldset className={styles.fieldset}>
            <legend>When it shows</legend>
            <div className={styles.row2}>
              <label className={styles.field}>
                From (date)
                <input type="date" name="showFromDate" value={f.showFromDate} onChange={(e) => set("showFromDate", e.target.value)} />
                <span className={styles.hint}>Empty: from the moment you publish.</span>
              </label>
              <label className={styles.field}>
                From (time)
                <input type="time" name="showFromTime" value={f.showFromTime} onChange={(e) => set("showFromTime", e.target.value)} />
              </label>
            </div>
            <div className={styles.row2}>
              <label className={styles.field}>
                Until (date)
                <input type="date" name="showUntilDate" value={f.showUntilDate} onChange={(e) => set("showUntilDate", e.target.value)} />
                <span className={styles.hint}>
                  {autoUntil
                    ? `Empty: until ${when(autoUntil)}, the morning after. Then the Pitch a story card comes back.`
                    : "Empty: until you remove it."}
                </span>
              </label>
              <label className={styles.field}>
                Until (time)
                <input type="time" name="showUntilTime" value={f.showUntilTime} onChange={(e) => set("showUntilTime", e.target.value)} />
              </label>
            </div>
          </fieldset>

          <div className={styles.actions}>
            <button className={styles.button} name="publish" value="live" disabled={saving}>
              {saving ? "Saving…" : "Save and publish"}
            </button>
            <button className={`${styles.button} ${styles.ghost}`} name="publish" value="draft" disabled={saving}>
              Save as draft
            </button>
            <button type="button" className={`${styles.button} ${styles.ghost}`} onClick={() => setF(preset("event"))}>
              Start a new card
            </button>
          </div>
          {state.message && (
            <p className={`${styles.message} ${state.ok ? styles.ok : styles.error}`} role="status">
              {state.message}
            </p>
          )}
        </form>

        <div className={styles.sticky}>
          <p className={`label ${styles.previewLabel}`}>preview (on the site it&apos;s drawn in particles)</p>
          <div className={styles.sky}>
            <section className={`${landing.card} ${landing.cardPreview} ${preview.countdown ? landing.cardCompact : ""}`} aria-label="Preview">
              <CardContent card={preview} now={now} />
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
