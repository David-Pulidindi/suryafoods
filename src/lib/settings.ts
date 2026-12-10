import "server-only";
import { mutate, readDbShared } from "./db";
import { resolveSettings, settingsFromDb } from "./settings-core";
import type { Settings } from "./types";

/** Current site settings: saved edits over the built-in defaults. */
export async function getSettings(): Promise<Settings> {
  return settingsFromDb(await readDbShared());
}

/** Replace whole groups of settings (e.g. { hero, announcement }). Other groups are kept. */
export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  return mutate((db) => {
    db.settings = { ...db.settings, ...patch };
    return resolveSettings(db.settings);
  });
}
