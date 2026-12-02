import "server-only";

// Trap pages: addresses that scanners try on every website, looking for a way
// in. This site has none of these pages, so nobody legitimate visits them.
// A visit is recorded (see proxy.ts) and the visitor sees the ordinary
// "page not found". The daily summary email is in trapReport.ts.

import { supabaseSecret } from "@/lib/supabase/secret";

/** Each trap: the address prefix, and its name in the dashboard and emails. */
export const TRAPS: { path: string; name: string }[] = [
  { path: "/wp-admin", name: "WordPress admin (/wp-admin)" },
  { path: "/wp-login.php", name: "WordPress sign-in (/wp-login.php)" },
  { path: "/.env", name: "Settings file (/.env)" },
  { path: "/.git", name: "Code history (/.git)" },
  { path: "/phpmyadmin", name: "Database panel (/phpmyadmin)" },
  { path: "/xmlrpc.php", name: "WordPress remote (/xmlrpc.php)" },
  { path: "/administrator", name: "Joomla admin (/administrator)" },
  { path: "/admin.php", name: "Admin script (/admin.php)" },
  { path: "/config.php", name: "Config script (/config.php)" },
];
export const OUTSIDE_CANADA = "Dashboard, from outside Canada";

export function trapFor(pathname: string) {
  return TRAPS.find((t) => pathname === t.path || pathname.startsWith(`${t.path}/`))?.name ?? null;
}

// A flood (thousands of visits a minute) shouldn't fill the database: past
// this many a minute, visits are counted only in Vercel's logs.
const PER_MINUTE = 60;
let minute = 0;
let count = 0;

/** Records one visit. Never throws: the visitor gets "page not found" either way. */
export async function recordVisit(trap: string, country: string, ip: string) {
  const now = Math.floor(Date.now() / 60_000);
  if (now !== minute) [minute, count] = [now, 0];
  if (++count > PER_MINUTE) return;
  const db = supabaseSecret();
  if (!db) return;
  const cleanIp = /^[0-9a-fA-F:.]{3,64}$/.test(ip) ? ip : "";
  const cleanCountry = /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : country === "unknown" ? "unknown" : "";
  try {
    const { error } = await db.from("trap_visits").insert({ trap, country: cleanCountry, ip: cleanIp });
    if (error) console.error("trap: couldn't record a visit:", error.code, error.message);
  } catch (err) {
    console.error("trap: couldn't record a visit:", err);
  }
}
