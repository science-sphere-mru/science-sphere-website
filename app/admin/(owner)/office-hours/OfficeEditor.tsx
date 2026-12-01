"use client";

import { useActionState, useState } from "react";
import { DAY_NAMES, type Office, dateText, formatTime, timetableRange, weekColumns } from "@/lib/officeHours";
import { type OfficeState, saveOffice } from "./actions";
import styles from "../../admin.module.css";

type Row = { key: number; day: number; from: string; to: string };

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const minutes = (t: string) => {
  const m = /^(\d{2}):(\d{2})$/.exec(t);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};
// Monday first, the weekend last
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export default function OfficeEditor({ office }: { office: Office }) {
  const [rows, setRows] = useState<Row[]>(() =>
    office.slots.map((s, i) => ({ key: i, day: s.day, from: hhmm(s.start), to: hhmm(s.end) })),
  );
  const [nextKey, setNextKey] = useState(office.slots.length);
  const [room, setRoom] = useState(office.room);
  const [pause, setPause] = useState(Boolean(office.pausedUntil));
  const [pausedUntil, setPausedUntil] = useState(office.pausedUntil ?? "");
  const [state, save, saving] = useActionState<OfficeState, FormData>(saveOffice, { ok: false, message: "" });

  const change = (key: number, patch: Partial<Row>) => setRows((old) => old.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const add = () => {
    const last = rows[rows.length - 1];
    setRows((old) => [...old, { key: nextKey, day: last?.day ?? 1, from: "10:00", to: "11:00" }]);
    setNextKey((k) => k + 1);
  };

  // the preview, from what's typed in so far (times that aren't finished yet are left out)
  const preview: Office = {
    room,
    pausedUntil: null,
    slots: rows
      .map((r) => ({ day: r.day, start: minutes(r.from), end: minutes(r.to) }))
      .filter((s) => !Number.isNaN(s.start) && !Number.isNaN(s.end) && s.end > s.start),
  };
  const columns = weekColumns(preview);
  const { first, last } = timetableRange(preview);
  const pct = (m: number) => `${((m - first) / (last - first)) * 100}%`;
  const hourMarks = Array.from({ length: (last - first) / 60 + 1 }, (_, i) => first + i * 60);

  return (
    <div className={styles.formGrid}>
      <form action={save}>
        <input type="hidden" name="slots" value={JSON.stringify(rows.map(({ day, from, to }) => ({ day, from, to })))} />
        <input type="hidden" name="pausedUntil" value={pause ? pausedUntil : ""} />
        <label className={styles.field}>
          Room
          <input name="room" value={room} onChange={(e) => setRoom(e.target.value)} maxLength={40} required />
        </label>

        <div className={styles.field}>Times</div>
        <ul className={styles.slotList}>
          {rows.map((r) => (
            <li key={r.key}>
              <label>
                <span className={styles.visuallyHidden}>Day</span>
                <select value={r.day} onChange={(e) => change(r.key, { day: Number(e.target.value) })}>
                  {DAY_ORDER.map((d) => (
                    <option key={d} value={d}>
                      {DAY_NAMES[d]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className={styles.visuallyHidden}>From</span>
                <input type="time" value={r.from} onChange={(e) => change(r.key, { from: e.target.value })} required />
              </label>
              <span aria-hidden="true">to</span>
              <label>
                <span className={styles.visuallyHidden}>To</span>
                <input type="time" value={r.to} onChange={(e) => change(r.key, { to: e.target.value })} required />
              </label>
              <button type="button" className={styles.linkButton} onClick={() => setRows((old) => old.filter((x) => x.key !== r.key))}>
                Remove
              </button>
            </li>
          ))}
          {rows.length === 0 && <li className={styles.note}>No times yet. The site will say the office is closed.</li>}
        </ul>
        <div className={styles.actions} style={{ marginTop: 10 }}>
          <button type="button" className={`${styles.button} ${styles.ghost}`} onClick={add}>
            + Add a time
          </button>
        </div>
        <p className={styles.note} style={{ marginTop: 8 }}>
          Add as many times on one day as you need.
        </p>

        <label className={styles.check}>
          <input type="checkbox" checked={pause} onChange={(e) => setPause(e.target.checked)} />
          Pause office hours (exams, holidays)
        </label>
        {pause && (
          <label className={styles.field}>
            Back on
            <input type="date" value={pausedUntil} onChange={(e) => setPausedUntil(e.target.value)} required />
            <span className={styles.hint}>
              {pausedUntil
                ? `Until then the site says: "Office hours are paused until ${dateText(pausedUntil)}".`
                : "The day office hours start again."}
            </span>
          </label>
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
        <p className={`label ${styles.previewLabel}`}>preview</p>
        <div className={styles.panel}>
          <div className={styles.weekGrid} style={{ gridTemplateColumns: `52px repeat(${columns.length}, 1fr)` }}>
            <div className={styles.weekTimes}>
              {hourMarks.map((h) => (
                <span key={h} style={{ top: pct(h) }}>
                  {formatTime(h).replace(":00", "")}
                </span>
              ))}
            </div>
            {columns.map((c) => (
              <div key={c.day} className={styles.weekDay}>
                <span className={styles.weekDayName}>{c.name.slice(0, 3)}</span>
                <div className={styles.weekTrack}>
                  {c.slots.map((s) => (
                    <span
                      key={`${s.start}-${s.end}`}
                      className={styles.weekSlot}
                      style={{ top: pct(s.start), height: `calc(${pct(s.end)} - ${pct(s.start)})` }}
                    >
                      {formatTime(s.start)}–{formatTime(s.end)}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
