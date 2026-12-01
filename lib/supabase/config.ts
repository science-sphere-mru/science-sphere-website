// Where the site's Supabase project is. Set in Vercel → Settings → Environment Variables.
// The publishable key is meant to be public: the database rules (supabase/migrations) decide what it can do.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** false until the Supabase settings are added (e.g. on your own computer without them) */
export const supabaseReady = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
