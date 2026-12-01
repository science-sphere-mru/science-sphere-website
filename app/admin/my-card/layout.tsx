import Link from "next/link";
import { Suspense } from "react";
import { requireMember } from "@/lib/admin/session";
import { signOut } from "../login/actions";
import styles from "../admin.module.css";

/** Who's signed in; also turns away anyone who isn't an editor with a card. */
async function Who() {
  const me = await requireMember();
  return (
    <>
      <span className={styles.who}>{me.email} · team member</span>
      <form action={signOut}>
        <button className={styles.linkButton}>Sign out</button>
      </form>
    </>
  );
}

/** An editor's own corner of the dashboard: only their card. */
export default function MyCardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className={styles.bar}>
        <Link href="/admin/my-card" className={styles.brand}>
          SCIENCE_SPHERE
        </Link>
        <span>{"//"} admin</span>
        <span className={styles.spacer} />
        <Suspense fallback={null}>
          <Who />
        </Suspense>
      </div>
      <div className={styles.shell}>
        <nav className={styles.side} aria-label="Dashboard">
          <Link href="/admin/my-card" aria-current="page">
            My card
          </Link>
          <span className={styles.grow} />
          <a href="/team" target="_blank" rel="noopener">
            View the Team page ↗
          </a>
        </nav>
        <main className={styles.main}>
          <Suspense fallback={<p className="label">loading…</p>}>{children}</Suspense>
        </main>
      </div>
    </>
  );
}
