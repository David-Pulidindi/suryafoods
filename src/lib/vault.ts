import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from "node:crypto";
import { getSecret } from "./secret";

/**
 * Encryption helpers (AES-256-GCM: encrypted and tamper-proof).
 *  - sealSecret/openSecret: small values stored inside the database (two-step sign-in secrets), keyed from the
 *    server secret, so a copy of the database file alone can't reveal them.
 *  - dataKey/encryptBytes/decryptBytes: the whole database file, keyed from DATA_ENCRYPTION_KEY when it is set.
 *  - passphrase envelopes: downloadable backups protected with a passphrase you choose.
 */

const b64 = (b: Buffer) => b.toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url");

function localKey(): Buffer {
  return createHash("sha256").update("seal:v1:" + getSecret()).digest();
}

export function sealSecret(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", localKey(), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${b64(iv)}.${b64(c.getAuthTag())}.${b64(ct)}`;
}

export function openSecret(sealed: string): string {
  const [v, iv, tag, ct] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || !ct) throw new Error("Bad sealed value");
  const d = createDecipheriv("aes-256-gcm", localKey(), unb64(iv));
  d.setAuthTag(unb64(tag));
  return Buffer.concat([d.update(unb64(ct)), d.final()]).toString("utf8");
}

/* ---------- the database file ---------- */

export const ENC_MARK = "SFENC1";

export function dataKey(): Buffer | null {
  const k = process.env.DATA_ENCRYPTION_KEY;
  if (!k) return null;
  if (k.length < 16) throw new Error("DATA_ENCRYPTION_KEY must be at least 16 characters.");
  return scryptSync(k, "surya-foods-db-v1", 32);
}

export function encryptText(plain: string, key: Buffer): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `${ENC_MARK}.${b64(iv)}.${b64(c.getAuthTag())}.${b64(ct)}`;
}

export function isEncryptedText(text: string): boolean {
  return text.startsWith(ENC_MARK + ".");
}

export function decryptText(text: string, key: Buffer): string {
  const [, iv, tag, ct] = text.trim().split(".");
  if (!iv || !tag || !ct) throw new Error("The database file is damaged.");
  const d = createDecipheriv("aes-256-gcm", key, unb64(iv));
  d.setAuthTag(unb64(tag));
  return Buffer.concat([d.update(unb64(ct)), d.final()]).toString("utf8");
}

/* ---------- passphrase-protected backups ---------- */

export interface BackupEnvelope {
  format: "surya-backup-v1";
  kdf: "scrypt";
  salt: string;
  iv: string;
  tag: string;
  data: string;
}

export function sealWithPassphrase(plain: string, passphrase: string): BackupEnvelope {
  const salt = randomBytes(16);
  const key = scryptSync(passphrase, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 128 * 32768 * 8 * 2 });
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return { format: "surya-backup-v1", kdf: "scrypt", salt: b64(salt), iv: b64(iv), tag: b64(c.getAuthTag()), data: b64(ct) };
}

export function openWithPassphrase(env: BackupEnvelope, passphrase: string): string {
  const key = scryptSync(passphrase, unb64(env.salt), 32, { N: 32768, r: 8, p: 1, maxmem: 128 * 32768 * 8 * 2 });
  const d = createDecipheriv("aes-256-gcm", key, unb64(env.iv));
  d.setAuthTag(unb64(env.tag));
  return Buffer.concat([d.update(unb64(env.data)), d.final()]).toString("utf8");
}
