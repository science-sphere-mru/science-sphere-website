import type { Metadata } from "next";
import { requireOwner } from "@/lib/admin/session";
import { DEFAULT_OFFICE, type Office } from "@/lib/officeHours";
import { supabaseForRequest } from "@/lib/supabase/server";
import OfficeEditor from "./OfficeEditor";
import styles from "../../admin.module.css";

export const metadata: Metadata = { title: "Office hours" };

export default async function OfficeHoursPage() {
  await requireOwner();
  const supabase = await supabaseForRequest();
  const [hours, settings] = await Promise.all([
    supabase.from("office_hours").select("day, start_minute, end_minute").order("day").order("start_minute"),
    supabase.from("office_settings").select("room, paused_until").maybeSingle(),
  ]);
  const office: Office = {
    room: settings.data?.room ?? DEFAULT_OFFICE.room,
    pausedUntil: settings.data?.paused_until ?? null,
    slots: (hours.data ?? []).map((h) => ({ day: h.day, start: h.start_minute, end: h.end_minute })),
  };
  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">admin {"//"} office hours</p>
          <h1>Office hours</h1>
        </div>
      </div>
      <OfficeEditor office={office} />
    </>
  );
}
