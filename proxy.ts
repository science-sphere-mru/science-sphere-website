import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { OUTSIDE_CANADA, recordVisit, trapFor } from "@/lib/server/traps";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabaseReady } from "@/lib/supabase/config";

/**
 * Countries the dashboard opens from (two-letter codes). Normally only Canada.
 * Travelling? In Vercel, add ADMIN_COUNTRIES (e.g. "CA,US"), then redeploy.
 */
const COUNTRIES = (process.env.ADMIN_COUNTRIES || "CA").toUpperCase().split(/[\s,]+/).filter(Boolean);

/** The site's ordinary "page not found" (Lost in the ether). */
const notFound = (request: NextRequest) => NextResponse.rewrite(new URL("/not-a-page", request.url), { status: 404 });

/**
 * Runs only on /admin and the trap pages (lib/server/traps.ts). A trap visit
 * is recorded and gets "page not found". On /admin, first, anyone outside Canada gets the site's ordinary
 * "page not found", so the dashboard looks like it isn't there at all. Then it keeps a signed-in owner's session fresh (sign-ins are
 * short-lived and get renewed here). It does not decide who may see what:
 * every dashboard page and action checks that itself.
 */
export async function proxy(request: NextRequest) {
  // Vercel says which country each visitor is in. On your own computer there's no such
  // information, so it's let through there (and only there).
  const country = request.headers.get("x-vercel-ip-country")?.toUpperCase() ?? (process.env.VERCEL ? "unknown" : "local");
  const ip = request.headers.get("x-real-ip") ?? "";

  const trap = trapFor(request.nextUrl.pathname);
  if (trap) {
    console.warn(`trap: a visit to ${trap} from ${country}`);
    await recordVisit(trap, country, ip);
    return notFound(request);
  }

  if (country !== "local" && !COUNTRIES.includes(country)) {
    console.warn(`admin: turned away a visit from outside Canada (${country}) to ${request.nextUrl.pathname}`);
    await recordVisit(OUTSIDE_CANADA, country, ip);
    return notFound(request);
  }

  let response = NextResponse.next({ request });
  if (!supabaseReady) return response;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    // the trap pages: keep in step with TRAPS in lib/server/traps.ts
    "/wp-admin/:path*",
    "/wp-login.php",
    "/.env/:path*",
    "/.git/:path*",
    "/phpmyadmin/:path*",
    "/xmlrpc.php",
    "/administrator/:path*",
    "/admin.php",
    "/config.php",
  ],
};
