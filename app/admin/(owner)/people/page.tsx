import type { Metadata } from "next";
import { requireOwner } from "@/lib/admin/session";
import { supabaseSecret } from "@/lib/supabase/secret";
import { supabaseForRequest } from "@/lib/supabase/server";
import PeopleEditor, { type Person } from "./PeopleEditor";
import styles from "../../admin.module.css";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage() {
  const me = await requireOwner();
  const supabase = await supabaseForRequest();
  const { data } = await supabase.from("admins").select("email, name, protected, added_at, added_by").order("added_at");

  // when each person last signed in (only the server can see sign-in accounts)
  const lastSignIn = new Map<string, string>();
  const secret = supabaseSecret();
  if (secret) {
    const { data: users } = await secret.auth.admin.listUsers({ perPage: 1000 });
    for (const u of users?.users ?? []) if (u.email && u.last_sign_in_at) lastSignIn.set(u.email.toLowerCase(), u.last_sign_in_at);
  }

  const people: Person[] = (data ?? []).map((p) => ({
    email: p.email,
    name: p.name,
    protected: p.protected,
    lastSignIn: lastSignIn.get(p.email) ?? null,
    isMe: p.email === me.email,
  }));

  return (
    <>
      <div className={styles.head}>
        <div>
          <p className="label">admin {"//"} people</p>
          <h1>People</h1>
        </div>
      </div>
      <PeopleEditor people={people} />
    </>
  );
}
