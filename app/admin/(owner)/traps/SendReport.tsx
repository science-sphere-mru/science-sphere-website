"use client";

import { useState, useTransition } from "react";
import type { ReportResult } from "@/lib/server/trapReport";
import { sendReportNow } from "./actions";
import styles from "../../admin.module.css";

export default function SendReport() {
  const [result, setResult] = useState<ReportResult | null>(null);
  const [busy, start] = useTransition();
  return (
    <div>
      <button type="button" className={styles.button} disabled={busy} onClick={() => start(async () => setResult(await sendReportNow()))}>
        {busy ? "Sending…" : "Send report now"}
      </button>
      {result && (
        <p className={`${styles.message} ${result.ok ? styles.ok : styles.error}`} role="status">
          {result.message}
        </p>
      )}
    </div>
  );
}
