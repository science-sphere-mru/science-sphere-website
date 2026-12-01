import type { Metadata } from "next";
import { requireOwner } from "@/lib/admin/session";
import { CARD_COLUMNS, fromRow } from "@/lib/landingCardData";
import { supabaseForRequest } from "@/lib/supabase/server";
import CardEditor from "./CardEditor";
import styles from "../../admin.module.css";

export const metadata: Metadata = { title: "Landing card" };

export default async function LandingCardPage() {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const { data } = await supabase.from("landing_cards").select(CARD_COLUMNS).order("show_from", { ascending: false }).limit(40);
  const cards = (data ?? []).map((r) => fromRow(r as Parameters<typeof fromRow>[0]));
  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">admin {"//"} landing card</p>
          <h1>Landing card</h1>
        </div>
      </div>
      {/* eslint-disable-next-line react-hooks/purity -- a server page renders once per visit; this is that moment */}
      <CardEditor cards={cards} loadedAt={Date.now()} />
    </>
  );
}
