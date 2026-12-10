import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { DB } from "./types";
import { seedDb } from "./seed";
import { normalizeDb } from "./db-core";
import { dataKey, decryptText, encryptText, isEncryptedText } from "./vault";

/**
 * File-backed store (one JSON document) behind a tiny API: readDb() and mutate().
 *
 *  - mutate() runs one change at a time (queued in-process). If the callback throws, nothing is
 *    written, so it behaves like a transaction. Orders and stock updates use this.
 *  - Writes are atomic (temp file + rename), so a crash can't leave a half-written file.
 *  - The parsed file is cached in memory until it changes, so pages stay fast.
 *  - A dated backup copy is kept every day (last 30), in DATA_DIR/backups.
 *
 * Works on any host with a persistent writable disk (VPS, Render disk, Railway volume, local).
 * It does NOT work on serverless hosts with read-only/ephemeral disks (e.g. plain Vercel).
 * To move to PostgreSQL later, re-implement readDb/mutate against the database; the rest of the app
 * (pricing, orders, customers, admin) does not touch the file directly.
 */

export const dataDir = () => process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const dbFile = () => path.join(dataDir(), "db.json");
const KEEP_BACKUPS = 30;

type G = typeof globalThis & {
  __suryaQueue?: Promise<unknown>;
  __suryaCache?: { file: string; mtimeMs: number; size: number; db: DB };
  __suryaSeed?: DB;
};

/** The cached, up-to-date database. Shared: callers must treat it as read-only. */
async function loadShared(): Promise<DB> {
  const g = globalThis as G;
  const file = dbFile();
  try {
    const st = await fs.stat(file);
    const c = g.__suryaCache;
    if (c && c.file === file && c.mtimeMs === st.mtimeMs && c.size === st.size) return c.db;
    const text = await fs.readFile(file, "utf8");
    let json = text;
    if (isEncryptedText(text)) {
      const key = dataKey();
      if (!key) throw new Error("The data file is encrypted. Set DATA_ENCRYPTION_KEY to the key it was saved with. Nothing has been changed.");
      json = decryptText(text, key);
    }
    const db = normalizeDb(JSON.parse(json) as DB);
    g.__suryaCache = { file, mtimeMs: st.mtimeMs, size: st.size, db };
    return db;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return (g.__suryaSeed ??= normalizeDb(seedDb()));
    throw err;
  }
}

const load = async () => structuredClone(await loadShared());

async function backupOncePerDay(file: string) {
  try {
    const dir = path.join(dataDir(), "backups");
    const name = `db-${new Date().toISOString().slice(0, 10)}.json`;
    await fs.mkdir(dir, { recursive: true });
    try {
      await fs.access(path.join(dir, name));
      return; // today's backup exists
    } catch {
      /* not yet */
    }
    await fs.copyFile(file, path.join(dir, name));
    const all = (await fs.readdir(dir)).filter((f) => /^db-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    for (const old of all.slice(0, Math.max(0, all.length - KEEP_BACKUPS))) await fs.unlink(path.join(dir, old));
  } catch {
    /* a failed backup must never block an order */
  }
}

async function save(db: DB): Promise<void> {
  const g = globalThis as G;
  const file = dbFile();
  await fs.mkdir(dataDir(), { recursive: true });
  const tmp = file + ".tmp";
  const json = JSON.stringify(db, null, 2);
  const key = dataKey();
  // With DATA_ENCRYPTION_KEY set, the file on disk (and its daily copies) is unreadable without the key.
  await fs.writeFile(tmp, key ? encryptText(json, key) : json, { encoding: "utf8", mode: 0o600 });
  await fs.rename(tmp, file);
  const st = await fs.stat(file);
  g.__suryaCache = { file, mtimeMs: st.mtimeMs, size: st.size, db: structuredClone(db) };
  await backupOncePerDay(file);
}

/** A private copy you may change freely (changes are not saved; use mutate for that). */
export async function readDb(): Promise<DB> {
  return load();
}

/** Fast read-only view for pages. Never modify what it returns. */
export async function readDbShared(): Promise<Readonly<DB>> {
  return loadShared();
}

/** Serialised read-modify-write. Throw inside `fn` to abort without saving. */
export function mutate<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const g = globalThis as G;
  const prev = g.__suryaQueue ?? Promise.resolve();
  const run = prev.then(async () => {
    const db = await load();
    const result = await fn(db);
    await save(db);
    return result;
  });
  g.__suryaQueue = run.catch(() => undefined);
  return run;
}
