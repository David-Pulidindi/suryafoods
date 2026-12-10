import { hasPermission, requirePermission, sameOrigin } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { audit } from "@/lib/audit";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sealWithPassphrase } from "@/lib/vault";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

/**
 * Owner-only download of the whole database, locked with a passphrase the owner types.
 * POST only (so the passphrase never appears in a link or in logs), same-origin only.
 */
export async function POST(req: Request) {
  if (!(await hasPermission("team"))) return new Response("Not allowed.", { status: 403, headers: { "Cache-Control": "no-store" } });
  await requirePermission("team");
  if (!(await sameOrigin(req))) return new Response("Blocked.", { status: 403 });
  const rl = rateLimit(`backup:${clientIp(await headers())}`, 5, 15 * 60_000);
  if (!rl.ok) return new Response("Too many tries. Please wait a few minutes.", { status: 429 });
  const form = await req.formData();
  const passphrase = String(form.get("passphrase") ?? "");
  if (passphrase.length < 10 || passphrase.length > 200) return new Response("Use a passphrase of at least 10 characters.", { status: 400 });
  const db = await readDb();
  // Sign-in secrets (password hash, 2-step secrets, staff password hashes) never leave the server.
  db.security = { sessionVersion: 1 };
  db.users = db.users.map((u) => ({ ...u, passwordHash: "", totp: undefined }));
  const envelope = sealWithPassphrase(JSON.stringify(db), passphrase);
  await audit("Encrypted backup downloaded");
  return new Response(JSON.stringify(envelope), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="surya-backup-${new Date().toISOString().slice(0, 10)}.sfbackup"`,
      "Cache-Control": "no-store",
    },
  });
}
