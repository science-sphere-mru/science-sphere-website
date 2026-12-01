import Link from "next/link";
import { Suspense } from "react";
import { requireOwner } from "@/lib/admin/session";
import { signOut } from "../login/actions";
import SideNav from "./SideNav";
import styles from "../admin.module.css";

/** Who's signed in, at the top right. Also turns anyone who isn't an owner away. */
async function Who() {
  const owner = await requireOwner();
  return (
    <>
      <span className={styles.who}>{owner.email}</span>
      <form action={signOut}>
        <button className={styles.linkButton}>Sign out</button>
      </form>
    </>
  );
}

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className={styles.bar}>
        <Link href="/admin" className={styles.brand}>
          SCIENCE_SPHERE
        </Link>
        <span>{"//"} admin</span>
        <span className={styles.spacer} />
        <Suspense fallback={null}>
          <Who />
        </Suspense>
      </div>
      <div className={styles.shell}>
        <Suspense fallback={<nav className={styles.side} />}>
          <SideNav />
        </Suspense>
        <main className={styles.main}>
          <Suspense fallback={<p className="label">loading…</p>}>{children}</Suspense>
        </main>
      </div>
    </>
  );
}
