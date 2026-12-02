"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "../admin.module.css";

// Sections that aren't built yet are listed but greyed out.
const sections: { href: string; label: string; ready: boolean }[] = [
  { href: "/admin", label: "Home", ready: true },
  { href: "/admin/landing-card", label: "Landing card", ready: true },
  { href: "/admin/team", label: "Team", ready: true },
  { href: "/admin/issues", label: "Issues", ready: true },
  { href: "/admin/pitches", label: "Pitches", ready: true },
  { href: "/admin/office-hours", label: "Office hours", ready: true },
  { href: "/admin/people", label: "People", ready: true },
  { href: "/admin/changes", label: "Change log", ready: true },
  { href: "/admin/traps", label: "Trap visits", ready: true },
];

export default function SideNav() {
  const pathname = usePathname();
  return (
    <nav className={styles.side} aria-label="Dashboard">
      {sections.map((s) =>
        s.ready ? (
          <Link key={s.href} href={s.href} aria-current={pathname === s.href || (s.href !== "/admin" && pathname.startsWith(`${s.href}/`)) ? "page" : undefined}>
            {s.label}
          </Link>
        ) : (
          <span key={s.href} className={styles.soon}>
            {s.label}
          </span>
        ),
      )}
      <span className={styles.grow} />
      <Link href="/admin/help" aria-current={pathname === "/admin/help" ? "page" : undefined}>
        Help
      </Link>
      <a href="/" target="_blank" rel="noopener">
        View site ↗
      </a>
    </nav>
  );
}
