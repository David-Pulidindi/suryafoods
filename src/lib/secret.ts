import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Secret used to sign admin sessions and order links.
 *  1. SESSION_SECRET from the environment, if set (recommended in production).
 *  2. Otherwise a random secret is created once and kept in DATA_DIR/.secret (owner-only file),
 *     so it is unique to this installation and survives restarts. There is no shared default.
 */
let cached: { key: string; value: string } | undefined;

export function getSecret(): string {
  const fromEnv = process.env.SESSION_SECRET;
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  const dir = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
  if (cached?.key === dir) return cached.value;
  const file = path.join(dir, ".secret");
  mkdirSync(dir, { recursive: true });
  if (!existsSync(file)) {
    try {
      writeFileSync(file, randomBytes(48).toString("base64url"), { flag: "wx", mode: 0o600 });
    } catch {
      /* another process created it first */
    }
  }
  const value = readFileSync(file, "utf8").trim();
  try {
    chmodSync(file, 0o600);
  } catch {
    /* not supported on this file system */
  }
  cached = { key: dir, value };
  return value;
}

export function hmac(data: string): string {
  return createHmac("sha256", getSecret()).update(data).digest("base64url");
}
