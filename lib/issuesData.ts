import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { type Article, type Hotspot, type Issue, issues as BUILT_IN, pageImages } from "./issues";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabaseReady } from "./supabase/config";

export const ISSUES_TAG = "issues";

/** An issue as stored in Supabase (table issues). */
export type IssueRow = {
  id: string;
  number: number;
  season: string;
  colour: string;
  tab: string;
  cover_url: string;
  summary: string;
  articles: Article[];
  pages: string[];
  hotspots: Hotspot[];
  published: boolean;
};

export const ISSUE_COLUMNS = "id, number, season, colour, tab, cover_url, summary, articles, pages, hotspots, published";

export function toIssue(r: IssueRow): Issue {
  return {
    id: r.id,
    number: r.number,
    season: r.season,
    colour: r.colour,
    tab: r.tab,
    cover: r.cover_url || r.pages[0],
    summary: r.summary,
    articles: r.articles,
    pageCount: r.pages.length,
    pages: r.pages,
    hotspots: r.hotspots,
  };
}

/** The built-in Issues 1 to 3 as rows, for bringing them into the dashboard. */
export function builtInRows(): Omit<IssueRow, "published">[] {
  return BUILT_IN.map((i) => ({
    id: i.id,
    number: i.number,
    season: i.season,
    colour: { lime: "#e6f9af", green: "#aab026", sky: "#62c4da" }[i.colour as string] ?? "#e6f9af",
    tab: i.tab,
    cover_url: i.cover ?? "",
    summary: i.summary,
    articles: i.articles,
    pages: pageImages(i),
    hotspots: i.hotspots ?? [],
  }));
}

/**
 * The published issues. Cached (the dashboard refreshes this tag when an issue
 * is saved). Until issues have been added in the dashboard, or if Supabase
 * can't be reached, the built-in Issues 1 to 3 are used.
 */
export async function getIssues(): Promise<Issue[]> {
  "use cache";
  cacheTag(ISSUES_TAG);
  if (!supabaseReady) {
    cacheLife("hours");
    return BUILT_IN;
  }
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { data, error } = await supabase.from("issues").select(ISSUE_COLUMNS).eq("published", true).order("number", { ascending: false });
  if (error) {
    console.error("issues: could not load:", error.code, error.message);
    cacheLife("minutes");
    return BUILT_IN;
  }
  cacheLife("hours");
  return data && data.length ? (data as IssueRow[]).map(toIssue) : BUILT_IN;
}

export async function getIssueById(id: string): Promise<Issue | undefined> {
  return (await getIssues()).find((i) => i.id === id);
}
