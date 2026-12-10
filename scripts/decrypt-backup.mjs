#!/usr/bin/env node
// Opens a .sfbackup file made by the admin's "Encrypted backup" button.
// No dependencies. Usage:
//   node scripts/decrypt-backup.mjs surya-backup-2026-11-06.sfbackup out.json
// You will be asked for the passphrase (it is not echoed into shell history).
import { readFileSync, writeFileSync } from "node:fs";
import { createDecipheriv, scryptSync } from "node:crypto";
import { createInterface } from "node:readline";

const [file, out] = process.argv.slice(2);
if (!file || !out) {
  console.error("Usage: node scripts/decrypt-backup.mjs <backup.sfbackup> <output.json>");
  process.exit(1);
}
const env = JSON.parse(readFileSync(file, "utf8"));
if (env.format !== "surya-backup-v1") {
  console.error("This is not a Surya Foods backup file.");
  process.exit(1);
}
const rl = createInterface({ input: process.stdin, output: process.stderr });
rl.question("Backup passphrase: ", (pass) => {
  rl.close();
  try {
    const un = (s) => Buffer.from(s, "base64url");
    const key = scryptSync(pass, un(env.salt), 32, { N: 32768, r: 8, p: 1, maxmem: 128 * 32768 * 8 * 2 });
    const d = createDecipheriv("aes-256-gcm", key, un(env.iv));
    d.setAuthTag(un(env.tag));
    const plain = Buffer.concat([d.update(un(env.data)), d.final()]).toString("utf8");
    writeFileSync(out, plain, { mode: 0o600 });
    console.error(`Done. Wrote ${out}. It is NOT encrypted: keep it private and delete it when finished.`);
  } catch {
    console.error("Wrong passphrase, or the file is damaged.");
    process.exit(2);
  }
});
