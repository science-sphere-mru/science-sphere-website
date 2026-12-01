"use client";

import { usePathname } from "next/navigation";

/** Shows its contents on the magazine's pages, but not in the dashboard (/admin has its own bar). */
export default function PublicOnly({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;
  return <>{children}</>;
}
