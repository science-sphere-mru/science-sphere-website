import "server-only";

/** One line of the change log, as stored. */
export type LogRow = {
  id: number;
  at: string;
  who: string;
  table_name: string;
  action: "insert" | "update" | "delete";
  row_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
};

/** One save: everything one person changed in the same moment, described in a sentence. */
export type Change = { id: number; at: string; who: string; text: string; undoable: boolean };

const UNDOABLE = new Set(["landing_cards", "office_hours", "office_settings", "team_members"]);
const str = (v: unknown) => (typeof v === "string" ? v : "");

function describe(rows: LogRow[]): string {
  const parts: string[] = [];
  if (rows.some((r) => r.table_name === "office_hours" || r.table_name === "office_settings")) parts.push("changed the office hours");
  for (const r of rows) {
    const row = r.after ?? r.before ?? {};
    if (r.table_name === "landing_cards") {
      const title = `the landing card "${str(row.title)}"`;
      if (r.action === "insert") parts.push(`${row.status === "live" ? "published" : "drafted"} ${title}`);
      else if (r.action === "delete") parts.push(`removed ${title}`);
      else if (r.before?.status !== r.after?.status) parts.push(`${r.after?.status === "live" ? "published" : "took down"} ${title}`);
      else parts.push(`changed ${title}`);
    } else if (r.table_name === "team_members") {
      const name = str(row.name) || "a";
      if (r.action === "insert") parts.push(`added a Team card for ${name}`);
      else if (r.action === "delete") parts.push(`removed ${name}'s Team card`);
      else if (r.before?.photo_url !== r.after?.photo_url) parts.push(`gave ${name} a new photo`);
      else if (r.before?.visible !== r.after?.visible) parts.push(`${r.after?.visible ? "showed" : "hid"} ${name}'s Team card`);
      else if (r.before?.position !== r.after?.position) parts.push("changed the Team order");
      else parts.push(`changed ${name}'s Team card`);
    } else if (r.table_name === "admins") {
      const who = str(row.name) || str(row.email);
      parts.push(r.action === "insert" ? `added ${who} to People` : r.action === "delete" ? `removed ${who} from People` : `renamed ${who}`);
    }
  }
  return [...new Set(parts)].join(", ") || "made a change";
}

/** The log as a list of saves, newest first. */
export function groupChanges(rows: LogRow[]): Change[] {
  const groups = new Map<string, LogRow[]>();
  for (const r of rows) {
    const key = `${r.at}|${r.who}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.values()].map((g) => ({
    id: Math.max(...g.map((r) => r.id)),
    at: g[0].at,
    who: g[0].who,
    text: describe(g),
    undoable: g.some((r) => UNDOABLE.has(r.table_name)),
  }));
}
