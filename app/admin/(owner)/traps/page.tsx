import type { Metadata } from "next";
import { requireOwner } from "@/lib/admin/session";
import { supabaseForRequest } from "@/lib/supabase/server";
import SendReport from "./SendReport";
import styles from "../../admin.module.css";

export const metadata: Metadata = { title: "Trap visits" };

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Etc/GMT+6", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

/** 24 hours ago */
const dayAgo = () => new Date(Date.now() - 86_400_000).toISOString();

const countryName = (code: string) => {
  if (!/^[A-Z]{2}$/.test(code)) return code || "unknown";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};

export default async function TrapsPage() {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const since = dayAgo();
  const [{ data, error }, { count: today }] = await Promise.all([
    supabase.from("trap_visits").select("id, at, trap, country, ip, reported").order("id", { ascending: false }).limit(300),
    supabase.from("trap_visits").select("id", { count: "exact", head: true }).gte("at", since),
  ]);
  if (error) console.error("traps: couldn't load:", error.code, error.message);

  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">admin {"//"} trap visits</p>
          <h1>Trap visits</h1>
        </div>
      </div>
      <div className={styles.panel} style={{ marginBottom: 16 }}>
        <p style={{ margin: "0 0 10px" }}>
          Trap pages are addresses this site doesn&apos;t have, like /wp-admin, that scanners try on every website looking for a way in.
          Visits to them, and dashboard visits from outside Canada, show up here. They don&apos;t mean anyone got in: the visitor
          only ever sees &ldquo;page not found&rdquo;.
        </p>
        <p className={styles.note} style={{ marginBottom: 14 }}>
          A summary of new visits is emailed to the magazine inbox each morning (none on quiet days). Visits are kept for 30 days.
        </p>
        <SendReport />
      </div>
      {error ? (
        <div className={styles.panel}>
          <p className={styles.error}>Trap visits couldn&apos;t be loaded. Has part 9 of the database setup been run?</p>
        </div>
      ) : !data?.length ? (
        <div className={styles.panel}>
          <p className={styles.note}>No trap visits yet.</p>
        </div>
      ) : (
        <div className={styles.panel}>
          <p className={styles.note} style={{ marginBottom: 10 }}>
            {today ?? 0} in the last 24 hours. Showing the latest {data.length}.
          </p>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>When</th>
                <th>Trap</th>
                <th>From</th>
                <th>Internet address</th>
              </tr>
            </thead>
            <tbody>
              {data.map((v) => (
                <tr key={v.id}>
                  <td>
                    {when(v.at)}
                    {!v.reported && <span className={styles.note}> (new)</span>}
                  </td>
                  <td>{v.trap}</td>
                  <td>
                    <span className={styles.phoneLabel}>from: </span>
                    {countryName(v.country)}
                  </td>
                  <td className={styles.breakAll}>
                    <span className={styles.phoneLabel}>address: </span>
                    {v.ip || "unknown"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
