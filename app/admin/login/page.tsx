import type { Metadata } from "next";
import Link from "next/link";
import SignInForm from "./SignInForm";
import styles from "../admin.module.css";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <>
      <div className={styles.bar}>
        <Link href="/" className={styles.brand}>
          SCIENCE_SPHERE
        </Link>
        <span>{"//"} admin</span>
      </div>
      <main className={styles.signIn}>
        <div className={styles.panel}>
          <p className="label">admin {"//"} sign in</p>
          <h1>Sign in</h1>
          <SignInForm />
        </div>
      </main>
    </>
  );
}
