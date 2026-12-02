"use client";

import { useActionState, useState } from "react";
import { ISSUE_SWATCHES, tabFor } from "@/lib/issueColour";
import type { IssueRow } from "@/lib/issuesData";
import { type IssueState, saveBasics } from "../actions";
import styles from "../../../admin.module.css";

type Row = { title: string; by: string; page: string; hook: string };

export default function BasicsForm({ row }: { row: IssueRow }) {
  const [colour, setColour] = useState(row.colour.toLowerCase());
  const [articles, setArticles] = useState<Row[]>(() =>
    [0, 1, 2].map((i) => {
      const a = row.articles[i];
      return { title: a?.title ?? "", by: a?.by ?? "", page: a?.page ? String(a.page) : "", hook: a?.hook ?? "" };
    }),
  );
  const [state, save, saving] = useActionState<IssueState, FormData>(saveBasics, { ok: false, message: "" });
  // the tab: unchanged colour keeps the issue's own tab; a new colour gets a new one
  const tab = colour === row.colour.toLowerCase() ? row.tab : tabFor(colour);
  const set = (i: number, key: keyof Row, v: string) => setArticles((old) => old.map((a, j) => (j === i ? { ...a, [key]: v } : a)));

  return (
    <form action={save} className={styles.panel}>
      <p className="label">1 {"//"} the basics</p>
      <input type="hidden" name="id" value={row.id} />
      <input type="hidden" name="colour" value={colour} />
      <input type="hidden" name="articles" value={JSON.stringify(articles.map((a) => ({ ...a, page: Number(a.page) || undefined })))} />
      <div className={styles.row2}>
        <label className={styles.field}>
          Issue number
          <input value={row.number} readOnly aria-readonly />
        </label>
        <label className={styles.field}>
          Season
          <input name="season" defaultValue={row.season} maxLength={40} placeholder="Winter 2027" />
        </label>
      </div>
      <div className={styles.field}>
        Colour (to match the cover)
        <div className={styles.swatches}>
          {ISSUE_SWATCHES.map((s) => (
            <button
              key={s.hex}
              type="button"
              className={styles.swatch}
              style={{ background: s.hex }}
              aria-pressed={colour === s.hex}
              aria-label={s.name}
              onClick={() => setColour(s.hex)}
            />
          ))}
          <input type="color" value={colour} onChange={(e) => setColour(e.target.value.toLowerCase())} aria-label="Any other colour" />
        </div>
        <span className={styles.hint}>
          Its folder tab on the Issues page: <span className={styles.tabSample} style={{ background: tab }}>Issue #{row.number}</span> (made automatically)
        </span>
      </div>
      <label className={styles.field}>
        Summary (on the Issues page)
        <textarea name="summary" defaultValue={row.summary} maxLength={1200} rows={4} />
      </label>
      <div className={styles.field}>
        Featured articles (up to 3)
        {articles.map((a, i) => (
          <div key={i}>
            <div className={styles.articleRow}>
              <input value={a.title} onChange={(e) => set(i, "title", e.target.value)} placeholder="Title" aria-label={`Article ${i + 1} title`} maxLength={120} />
              <input value={a.by} onChange={(e) => set(i, "by", e.target.value)} placeholder="By" aria-label={`Article ${i + 1} writer`} maxLength={120} />
              <input value={a.page} onChange={(e) => set(i, "page", e.target.value.replace(/\D/g, ""))} placeholder="Page" inputMode="numeric" aria-label={`Article ${i + 1} page`} />
            </div>
            <input className={styles.articleHook} value={a.hook} onChange={(e) => set(i, "hook", e.target.value)} placeholder="A one-line teaser that makes people want to read it" aria-label={`Article ${i + 1} teaser`} maxLength={200} />
          </div>
        ))}
      </div>
      <button className={styles.button} disabled={saving}>
        {saving ? "Saving…" : "Save the basics"}
      </button>
      {state.message && (
        <p className={`${styles.message} ${state.ok ? styles.ok : styles.error}`} role="status">
          {state.message}
        </p>
      )}
    </form>
  );
}
