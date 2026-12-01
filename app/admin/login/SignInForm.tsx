"use client";

import { useActionState } from "react";
import { type SignInState, signIn } from "./actions";
import styles from "../admin.module.css";

const start: SignInState = { step: "email", email: "", message: "", error: false };

export default function SignInForm() {
  const [state, act, busy] = useActionState(signIn, start);

  if (state.step === "email") {
    return (
      <form action={act}>
        <input type="hidden" name="step" value="email" />
        <p className={styles.note}>
          Enter your email. If it&apos;s on the team list, we&apos;ll email you a sign-in code. There&apos;s no password.
        </p>
        <label className={styles.field}>
          Email
          <input name="email" type="email" autoComplete="email" required defaultValue={state.email} />
        </label>
        <button className={styles.button} disabled={busy}>
          {busy ? "Sending…" : "Email me a code →"}
        </button>
        {state.message && (
          <p className={`${styles.message} ${state.error ? styles.error : ""}`} role="status">
            {state.message}
          </p>
        )}
      </form>
    );
  }

  return (
    <form action={act}>
      <input type="hidden" name="step" value="code" />
      <input type="hidden" name="email" value={state.email} />
      <p className={`${styles.note} ${state.error ? styles.error : ""}`} role={state.error ? "alert" : "status"}>
        {state.message}
      </p>
      <label className={styles.field}>
        Code from the email
        <input
          key={state.message}
          name="code"
          className={styles.code}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={12}
          required
          autoFocus
        />
      </label>
      <button className={styles.button} disabled={busy}>
        {busy ? "Checking…" : "Sign in →"}
      </button>
      <p className={styles.small}>
        Codes stop working after a few minutes, and each one works once.{" "}
        <a href="/admin/login">Use a different email or get a new code</a>
      </p>
    </form>
  );
}
