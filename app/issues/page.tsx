import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";
import IssueArchive from "@/components/IssueArchive";
import { getIssues } from "@/lib/issuesData";

export const metadata: Metadata = pageMeta({
  title: "Issues",
  description: "Every issue of Science Sphere, MRU's student science magazine, to read right here.",
  path: "/issues",
});

export default async function IssuesPage() {
  const issues = await getIssues();
  return (
    <main>
      <IssueArchive issues={issues} />
    </main>
  );
}
