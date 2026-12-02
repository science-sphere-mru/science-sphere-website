"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/admin/session";
import { type ReportResult, sendTrapReport } from "@/lib/server/trapReport";

/** "Send report now": the same email the daily job sends. */
export async function sendReportNow(): Promise<ReportResult> {
  await requireOwner();
  const res = await sendTrapReport();
  revalidatePath("/admin/traps");
  return res;
}
