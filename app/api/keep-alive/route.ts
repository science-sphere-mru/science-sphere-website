import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabaseReady } from "@/lib/supabase/config";

/**
 * The daily check-in (see vercel.json): Supabase pauses a free project after
 * about a week with no activity, so once a day this reads one small row.
 * If CRON_SECRET is set in Vercel, only Vercel's own scheduler may call it.
 */
export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Not found", { status: 404 });
  }
  if (!supabaseReady) return Response.json({ ok: false, reason: "not set up" }, { status: 503 });
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { error } = await supabase.from("office_settings").select("room").limit(1);
  if (error) {
    console.error("keep-alive: Supabase didn't answer:", error.code, error.message);
    return Response.json({ ok: false }, { status: 502 });
  }
  return Response.json({ ok: true, at: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
}
