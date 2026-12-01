import Link from "next/link";
import { type LandingCard, dayText, timeLeft, timeText } from "@/lib/landingCard";
import styles from "./Landing.module.css";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * What's inside the landing page's first card. The landing page draws it in
 * particles (the data-dots marks say how); the dashboard shows it as a preview.
 * `now` is passed in (and changes once a minute) so the countdown stays in step.
 */
export default function CardContent({ card, now }: { card: LandingCard; now: number }) {
  const left = card.startsAt ? timeLeft(card.startsAt, now) : null;
  const over = card.endsAt ? Date.parse(card.endsAt) <= now : false;
  return (
    <>
      <p className="label" data-dots="dim">
        {card.topLine}
      </p>
      <h2 data-dots="text">{card.title}</h2>
      {(card.startsAt || card.location) && (
        <dl>
          {card.startsAt && (
            <>
              <dt className="label" data-dots="dim">day</dt>
              <dd data-dots="text">{dayText(card.startsAt)}</dd>
              <dt className="label" data-dots="dim">time</dt>
              <dd data-dots="text">{timeText(card.startsAt, card.endsAt)}</dd>
            </>
          )}
          {card.location && (
            <>
              <dt className="label" data-dots="dim">where</dt>
              <dd data-dots="text">{card.location}</dd>
            </>
          )}
        </dl>
      )}
      {card.blurb && (
        <p className={styles.cardBlurb} data-dots="text">
          {card.blurb}
        </p>
      )}
      {card.countdown && left && !over && (
        <div className={styles.countdown} aria-label={left.done ? "Happening now" : `Starts in ${left.days} days, ${left.hours} hours and ${left.minutes} minutes`}>
          {left.done ? (
            <p className={styles.countdownNow} data-dots="text">
              happening now
            </p>
          ) : (
            [
              [left.days, "days"],
              [left.hours, "hrs"],
              [left.minutes, "min"],
            ].map(([n, unit]) => (
              <div key={unit}>
                <b data-dots="text">{pad(n as number)}</b>
                <span className="label" data-dots="dim">
                  {unit}
                </span>
              </div>
            ))
          )}
        </div>
      )}
      {card.buttons.length > 0 && (
        <div className={styles.cardButtons}>
          {card.buttons.map((b, i) => {
            const cls = `${styles.cardButton} ${i > 0 ? styles.cardButtonGhost : ""}`;
            return b.url.startsWith("/") ? (
              <Link key={i} href={b.url} className={cls} data-dots="button">
                {b.label}
              </Link>
            ) : (
              <a key={i} href={b.url} target="_blank" rel="noopener noreferrer" className={cls} data-dots="button">
                {b.label}
              </a>
            );
          })}
        </div>
      )}
    </>
  );
}
