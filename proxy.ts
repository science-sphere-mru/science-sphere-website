import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabaseReady } from "@/lib/supabase/config";

/**
 * Countries the dashboard opens from (two-letter codes). Normally only Canada.
 * Travelling? In Vercel, add ADMIN_COUNTRIES (e.g. "CA,US"), then redeploy.
 */
const COUNTRIES = (process.env.ADMIN_COUNTRIES || "CA").toUpperCase().split(/[\s,]+/).filter(Boolean);

/**
 * Runs only on /admin. First, anyone outside Canada gets the site's ordinary
 * "page not found", so the dashboard looks like it isn't there at all. Then it keeps a signed-in owner's session fresh (sign-ins are
 * short-lived and get renewed here). It does not decide who may see what:
 * every dashboard page and action checks that itself.
 */
export async function proxy(request: NextRequest) {
  // Vercel says which country each visitor is in. On your own computer there's no such
  // information, so it's let through there (and only there).
  const country = request.headers.get("x-vercel-ip-country")?.toUpperCase() ?? (process.env.VERCEL ? "unknown" : "local");
  if (country !== "local" && !COUNTRIES.includes(country)) {
    console.warn(`admin: turned away a visit from outside Canada (${country}) to ${request.nextUrl.pathname}`);
    return NextResponse.rewrite(new URL("/not-a-page", request.url), { status: 404 });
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

export const config = { matcher: ["/admin/:path*"] };
