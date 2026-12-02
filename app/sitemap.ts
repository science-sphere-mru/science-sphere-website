import type { MetadataRoute } from "next";
import { getIssues } from "@/lib/issuesData";
import { SITE_URL, publicPaths } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const issues = await getIssues();
  const pages = publicPaths.map((path) => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
    changeFrequency: "monthly" as const,
    priority: path === "/" ? 1 : 0.8,
  }));
  const issuePages = issues
    .filter((issue) => issue.pageCount > 0)
    .map((issue) => ({
      url: `${SITE_URL}/issues/${issue.id}`,
      changeFrequency: "yearly" as const,
      priority: 0.7,
      images: issue.cover ? [`${SITE_URL}${issue.cover}`] : undefined,
    }));
  return [...pages, ...issuePages];
}
