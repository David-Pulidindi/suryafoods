import "server-only";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Passwords are never stored as text. They are stored as scrypt hashes (salted, slow to guess).
 * The starting admin password below is such a hash: the password itself is not in the source code.
 */
const N = 32768;
const R = 8;
const P = 1;
const maxmem = 128 * N * R * 2;

export const BUILT_IN_HASH =
  "scrypt$32768$8$1$XKjPTqCOq9XaBLPc4kLCRw==$Y+r1oDlOC8ZNCH68or4tz/vXCxNJwocDAGftV5y1DOrkLdtVwBjOBVqD+Uk9we6ZGp/tbIc2DK6WLP6zQJmnxQ==";

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const h = scryptSync(password, salt, 64, { N, r: R, p: P, maxmem });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${h.toString("base64")}`;
}

export function verifyHash(password: string, stored: string): boolean {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  try {
    const expected = Buffer.from(hash, "base64");
    const got = scryptSync(password, Buffer.from(salt, "base64"), expected.length, { N: Number(n), r: Number(r), p: Number(p), maxmem });
    return got.length === expected.length && timingSafeEqual(got, expected);
  } catch {
    return false;
  }
}
