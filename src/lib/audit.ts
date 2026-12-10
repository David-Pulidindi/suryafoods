import "server-only";
import { headers } from "next/headers";
import { mutate, readDbShared } from "./db";
import { clientIp } from "./rate-limit";
import { currentUser } from "./auth";
import type { AuditEntry } from "./types";

/** Write one line to the admin activity log. Never throws: a logging problem must not block real work. */
export async function audit(action: string, detail = "", who?: string): Promise<void> {
  try {
    const ip = clientIp(await headers());
    const by = who ?? (await currentUser())?.name;
    await mutate((db) => {
      db.audit.unshift({ at: new Date().toISOString(), action, detail: detail.slice(0, 300), ip, by });
      db.audit = db.audit.slice(0, 1000);
    });
  } catch {
    /* ignore */
  }
}

export async function listAudit(): Promise<readonly AuditEntry[]> {
  return (await readDbShared()).audit;
}
