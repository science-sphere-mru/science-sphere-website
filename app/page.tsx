import type { Metadata } from "next";
import Landing from "@/components/landing/Landing";
import { getIssues } from "@/lib/issuesData";
import { getLiveCards } from "@/lib/landingCardData";

// the title, description and share image come from app/layout.tsx
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  // the first card (set in the dashboard); cached, and refreshed when an owner saves
  const [{ cards, at }, issues] = await Promise.all([getLiveCards(), getIssues()]);
  return (
    <main>
      <Landing issues={issues} cards={cards} at={at} />
    </main>
  );
}
