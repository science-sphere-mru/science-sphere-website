import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Flipbook from "@/components/Flipbook";
import { pageImages } from "@/lib/issues";
import { getIssueById, getIssues } from "@/lib/issuesData";
import { pageMeta } from "@/lib/site";
import styles from "./reader.module.css";

// Build a page for every issue ahead of time.
export async function generateStaticParams() {
  return (await getIssues()).map((issue) => ({ id: issue.id }));
}

export async function generateMetadata({ params }: PageProps<"/issues/[id]">): Promise<Metadata> {
  const { id } = await params;
  const issue = await getIssueById(id);
  if (!issue) return { title: "Issue not found" };
  return pageMeta({
    title: `Issue #${issue.number} · ${issue.season}`,
    description: issue.summary,
    path: `/issues/${issue.id}`,
  });
}

export default async function IssueReaderPage({ params }: PageProps<"/issues/[id]">) {
  const { id } = await params;
  const issue = await getIssueById(id);
  if (!issue) notFound();

  const pages = pageImages(issue);

  const toolbarStart = (
    <>
      <Link href="/issues" className={styles.back}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        All issues
      </Link>
      <h1 className={styles.heading}>
        Issue #{issue.number} <span className={styles.season}>{issue.season}</span>
      </h1>
    </>
  );

  return (
    <main className={styles.reader}>
      <div className={styles.stage}>
        {pages.length > 0 ? (
          <Flipbook
            pages={pages}
            hotspots={issue.hotspots}
            title={`Science Sphere Issue #${issue.number}`}
            toolbarStart={toolbarStart}
          />
        ) : (
          <>
            <div className={styles.emptyBar}>{toolbarStart}</div>
            <p className={styles.empty}>
              The pages for this issue haven&apos;t been uploaded yet. Check back soon!
            </p>
          </>
        )}
      </div>
    </main>
  );
}
