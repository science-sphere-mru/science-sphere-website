import type { Metadata } from "next";
import { pageMeta } from "@/lib/site";
import PitchForm from "@/components/PitchForm";
import styles from "./pitch.module.css";

export const metadata: Metadata = pageMeta({
  title: "Pitch a Story",
  description: "Write, draw, film or record something about science for Science Sphere, MRU's student science magazine.",
  path: "/pitch",
});

export default function PitchPage() {
  return (
    <main className={styles.page}>
      <div className="wrap">
        <header className={styles.hero}>
          <p className="label">specimen // pitch_form // open call</p>
          <h1 className={styles.title}>Pitch a Story</h1>
          <p className={styles.lede}>
            Write an article, poem, letter or op-ed. Draw something that inspires you about your discipline. Make a collage.
            Share your research or your journey. Whatever science idea you have, we want to hear about it.
          </p>
          <p className={styles.lede2}>Fill in the form below. Where it helps, a guide on the right shows you what we look for.</p>
        </header>
        {/* pitches send from the website once Resend is set up; until then Send opens an email */}
        <PitchForm live={Boolean(process.env.RESEND_API_KEY && process.env.SUPABASE_SECRET_KEY)} turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""} />
      </div>
    </main>
  );
}
