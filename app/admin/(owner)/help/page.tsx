import type { Metadata } from "next";
import { requireOwner } from "@/lib/admin/session";
import { GUIDE, GUIDE_INTRO } from "@/lib/helpGuide";
import styles from "../../admin.module.css";

export const metadata: Metadata = { title: "Help" };

/** The guide (lib/helpGuide.ts). The Google Docs version has the same words, plus screenshots. */
export default async function HelpPage() {
  await requireOwner();
  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">admin {"//"} help</p>
          <h1>Help</h1>
        </div>
      </div>
      <div className={styles.help}>
        <p>{GUIDE_INTRO}</p>
        <nav className={styles.panel} aria-label="In this guide">
          <p className="label">in this guide</p>
          <ol className={styles.helpContents}>
            {GUIDE.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title.replace(/^\d+\.\s*/, "")}</a>
              </li>
            ))}
          </ol>
        </nav>
        {GUIDE.map((s) => (
          <section key={s.id} id={s.id} className={styles.helpSection}>
            <h2>{s.title}</h2>
            {s.blocks.map((b, i) =>
              b.t === "p" ? (
                <p key={i}>{b.text}</p>
              ) : b.t === "tip" ? (
                <p key={i} className={styles.helpTip}>
                  {b.text}
                </p>
              ) : b.t === "steps" ? (
                <ol key={i}>
                  {b.items.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ol>
              ) : b.t === "list" ? (
                <ul key={i}>
                  {b.items.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              ) : null,
            )}
            <p className={styles.note}>
              <a href="#top">Back to the top ↑</a>
            </p>
          </section>
        ))}
      </div>
    </>
  );
}
