"use client";

import { useEffect, useRef, useState } from "react";
import Heart from "@/components/Heart";
import {
  DAY_NAMES,
  type Office,
  type Slot,
  TIME_ZONE,
  UTC_OFFSET_HOURS,
  formatTime,
  isPaused,
  nowInCalgary,
  officeStatus,
  timetableRange,
  weekColumns,
} from "@/lib/officeHours";
import styles from "@/app/contact/contact.module.css";

const short = (s: Slot) =>
  `${DAY_NAMES[s.day].slice(0, 3).toUpperCase()} ${formatTime(s.start)}–${formatTime(s.end)}`;
const same = (a: Slot | null, b: Slot) => !!a && a.day === b.day && a.start === b.start && a.end === b.end;

/** The ticking clock; null until the page is in the browser. */
export function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the clock only exists in the browser
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** The small status light under the title: the heart, beating while someone's in. */
export function OfficeLight({ office }: { office: Office }) {
  const now = useNow();
  const status = now ? officeStatus(office, now) : null;
  return (
    <span
      className={`${styles.light} ${status?.open ? styles.lightOpen : ""}`}
      role="status"
    >
      <Heart size={30} beating={!!status?.open} />
      {status ? status.text : "Checking the office..."}
      {status?.open && (
        <span className={styles.lightRoom}>in {office.room}</span>
      )}
    </span>
  );
}

/** A calendar file for the next time this slot comes round, in Calgary time. */
function visitFile(slot: Slot, now: Date, room: string) {
  const { day, minutes } = nowInCalgary(now);
  let ahead = (slot.day - day + 7) % 7;
  if (ahead === 0 && minutes >= slot.end) ahead = 7;
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(now)
    .split("-")
    .map(Number);
  const date = new Date(Date.UTC(ymd[0], ymd[1] - 1, ymd[2] + ahead));
  const d = date.toISOString().slice(0, 10).replace(/-/g, "");
  // written in UTC, so calendar apps that still think Alberta changes its clocks get it right
  const utc = (m: number) =>
    new Date(Date.UTC(ymd[0], ymd[1] - 1, ymd[2] + ahead, UTC_OFFSET_HOURS, m))
      .toISOString()
      .replace(/[-:]/g, "")
      .slice(0, 15) + "Z";
  const stamp = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Science Sphere//Office hours//EN",
    "BEGIN:VEVENT",
    `UID:${d}-${slot.day}-${slot.start}@science-sphere`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${utc(slot.start)}`,
    `DTEND:${utc(slot.end)}`,
    "SUMMARY:Science Sphere office hours",
    `LOCATION:${room}\\, Mount Royal University`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

/**
 * The office hours. The section holds still while you scroll through it: the
 * days switch on one by one and each day's block springs into existence.
 * Tapping a block picks it in the terminal, which can then save it to your
 * calendar.
 */
export default function ContactOffice({ office }: { office: Office }) {
  const now = useNow();
  const status = now ? officeStatus(office, now) : null;
  const paused = now ? isPaused(office, now) : false;
  const columns = weekColumns(office);
  const dayCount = columns.length;
  const { first: FIRST, last: LAST } = timetableRange(office);
  const hours = Array.from({ length: (LAST - FIRST) / 60 + 1 }, (_, i) => FIRST + i * 60);
  const pct = (m: number) => `${((m - FIRST) / (LAST - FIRST)) * 100}%`;
  const cal = now ? nowInCalgary(now) : null;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0); // how many days have sprung in
  const [picked, setPicked] = useState<Slot | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no motion: show everything at once
      setShown(dayCount);
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = wrap.getBoundingClientRect();
      const p = Math.max(
        0,
        Math.min(1, -r.top / Math.max(1, r.height - window.innerHeight)),
      );
      // the first block lands as the section arrives, then one every 16% of the
      // scroll; the last lands at about 70%, leaving a short hold to tap one
      const arrived = r.top < window.innerHeight * 0.35;
      setShown(
        arrived ? Math.min(dayCount, 1 + Math.floor(p / 0.16)) : 0,
      );
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [dayCount]);

  const time = now
    ? new Intl.DateTimeFormat("en-CA", {
        timeZone: TIME_ZONE,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }).format(now)
    : "--:--:--";

  const rows: [string, string, string?][] = [
    ["ROOM", office.room],
    ["LOCAL TIME", `${time} CGY`],
    [
      "STATUS",
      status ? (status.open ? "OPEN" : paused ? "PAUSED" : "CLOSED") : "...",
      status?.open ? styles.readOpen : styles.readClosed,
    ],
    ["DAYS LOADED", `${shown}/${columns.length}`],
  ];

  const save = () => {
    if (!picked || !now) return;
    const blob = new Blob([visitFile(picked, now, office.room)], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `science-sphere-${DAY_NAMES[picked.day].toLowerCase()}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div ref={wrapRef} className={styles.officeWrap}>
      <div className={styles.officeStage}>
        <p className={`label ${styles.blockLabel}`}>01 {"//"} office hours</p>
        <div className={styles.office}>
          <div className={styles.side}>
            <div className={styles.readout} aria-live="polite">
              {rows.map(([k, v, cls]) => (
                <p key={k} className={styles.readLine}>
                  <span className={styles.prompt}>&gt;</span>
                  <span className={styles.readKey}>{k}</span>
                  <span className={styles.dots} aria-hidden="true" />
                  <span className={cls}>{v}</span>
                </p>
              ))}
              <p className={`${styles.readLine} ${styles.readGap}`}>
                <span className={styles.prompt}>&gt;</span>
                {picked ? (
                  <span>
                    VISIT {short(picked)}
                    <br />
                    <button
                      type="button"
                      className={styles.saveVisit}
                      onClick={save}
                    >
                      [ add to my calendar ↓ ]
                    </button>{" "}
                    <button
                      type="button"
                      className={styles.clearVisit}
                      onClick={() => setPicked(null)}
                    >
                      [ x ]
                    </button>
                  </span>
                ) : (
                  <span className={styles.readHint}>
                    {shown < columns.length
                      ? "loading timetable"
                      : "tap a block to plan a visit"}
                    <span className={styles.cursorBlink} aria-hidden="true" />
                  </span>
                )}
              </p>
            </div>
            <OfficeLight office={office} />
          </div>

          <div className={styles.week} aria-label="Office hours this week">
            <div className={styles.times} aria-hidden="true">
              {hours.map((h) => (
                <span key={h} style={{ top: pct(h) }}>
                  {formatTime(h).replace(":00", "")}
                </span>
              ))}
            </div>
            {columns.map((d, i) => {
              const today = cal?.day === d.day;
              const on = i < shown;
              return (
                <div
                  key={d.day}
                  className={`${styles.dayCol} ${today ? styles.today : ""} ${on ? styles.on : ""}`}
                >
                  <span className={styles.dayName}>
                    {d.name.slice(0, 3)}
                    {today && (
                      <span className={styles.todayMark}>{"//"} today</span>
                    )}
                  </span>
                  <div className={styles.dayTrack}>
                    {hours.slice(1, -1).map((h) => (
                      <span
                        key={h}
                        className={styles.hourLine}
                        style={{ top: pct(h) }}
                      />
                    ))}
                    {d.slots.map((slot) => (
                      <button
                        key={`${slot.start}-${slot.end}`}
                        type="button"
                        className={`${styles.slot} ${same(picked, slot) ? styles.slotPicked : ""}`}
                        style={{
                          top: pct(slot.start),
                          height: `calc(${pct(slot.end)} - ${pct(slot.start)})`,
                        }}
                        onClick={() => setPicked(same(picked, slot) ? null : slot)}
                        tabIndex={on ? 0 : -1}
                        aria-label={`${d.name}, ${formatTime(slot.start)} to ${formatTime(slot.end)}. Plan a visit`}
                      >
                        {formatTime(slot.start)}
                        <br />
                        {formatTime(slot.end)}
                      </button>
                    ))}
                    {today &&
                      cal &&
                      cal.minutes > FIRST &&
                      cal.minutes < LAST && (
                        <span
                          className={styles.nowLine}
                          style={{ top: pct(cal.minutes) }}
                          aria-hidden="true"
                        />
                      )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
