import type { Metadata } from "next";
import styles from "./admin.module.css";

// The dashboard is never shown in search engines.
export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · Dashboard · Science Sphere" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={styles.admin}>{children}</div>;
}
