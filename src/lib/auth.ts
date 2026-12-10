import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mutate, readDbShared } from "./db";
import { hmac } from "./secret";
import { BUILT_IN_HASH, hashPassword, verifyHash } from "./password";
import { can, type Permission } from "./permissions";
import { OWNER_ID } from "./users";
import type { Role } from "./types";

const COOKIE = "sf_admin";
const PENDING = "sf_2fa";
const TTL_SECONDS = 60 * 60 * 6;
const PENDING_SECONDS = 5 * 60;

const sha = (s: string) => createHash("sha256").update(s).digest();

export interface SessionUser {
  id: string;
  name: string;
  username: string;
  role: Role;
}

/* ---------- passwords ---------- */

/** Where the owner's password comes from. */
export async function passwordSource(): Promise<"changed" | "env" | "built-in"> {
  const db = await readDbShared();
  if (db.security.passwordHash) return "changed";
  return process.env.ADMIN_PASSWORD ? "env" : "built-in";
}

/** Owner password. Order of precedence: one changed in Security, then ADMIN_PASSWORD, then the built-in (hashed) one. */
export async function verifyPassword(input: string): Promise<boolean> {
  if (!input || input.length > 200) return false;
  const db = await readDbShared();
  if (db.security.passwordHash) return verifyHash(input, db.security.passwordHash);
  if (process.env.ADMIN_PASSWORD) return timingSafeEqual(sha(input), sha(process.env.ADMIN_PASSWORD));
  return verifyHash(input, BUILT_IN_HASH);
}

export async function setAdminPassword(newPassword: string): Promise<void> {
  const hash = hashPassword(newPassword);
  await mutate((db) => {
    db.security.passwordHash = hash;
    db.security.sessionVersion += 1; // every other sign-in stops working
  });
}

export async function signOutEverywhere(): Promise<void> {
  await mutate((db) => {
    db.security.sessionVersion += 1; // owner and all staff
  });
}

let dummy: string | undefined;

/** Check a sign-in name and password. Staff are looked up by name; a blank name or "owner" is the owner. Always does a hash check, so timing doesn't reveal which names exist. */
export async function authenticate(username: string, password: string): Promise<{ id: string; name: string; role: Role } | null> {
  if (!password || password.length > 200) return null;
  const uname = username.trim().toLowerCase();
  if (uname === "" || uname === OWNER_ID) {
    return (await verifyPassword(password)) ? { id: OWNER_ID, name: "Owner", role: "owner" } : null;
  }
  const db = await readDbShared();
  const u = db.users.find((x) => x.username === uname && x.active);
  dummy ??= hashPassword("not-a-real-password");
  const ok = verifyHash(password, u?.passwordHash ?? dummy);
  return u && ok ? { id: u.id, name: u.name, role: u.role } : null;
}

export async function verifyUserPassword(uid: string, password: string): Promise<boolean> {
  if (uid === OWNER_ID) return verifyPassword(password);
  const u = (await readDbShared()).users.find((x) => x.id === uid);
  return !!u && verifyHash(password, u.passwordHash);
}

/* ---------- signed cookies ---------- */

function sign(body: string): string {
  return `${body}.${hmac("admin:" + body)}`;
}

function unsign(token: string | undefined, parts: number): string[] | null {
  if (!token) return null;
  const p = token.split(".");
  if (p.length !== parts + 1) return null;
  const sig = p.pop() as string;
  const expected = hmac(`admin:${p.join(".")}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return p;
}

const cookieOpts = (maxAge: number, path = "/") => ({ httpOnly: true, sameSite: "strict" as const, secure: process.env.NODE_ENV === "production", path, maxAge });

export async function startSession(uid: string) {
  const db = await readDbShared();
  const uv = uid === OWNER_ID ? 0 : (db.users.find((u) => u.id === uid)?.sessionVersion ?? 0);
  const body = `${Date.now() + TTL_SECONDS * 1000}.${db.security.sessionVersion}.${uv}.${uid}.${randomBytes(9).toString("base64url")}`;
  (await cookies()).set(COOKIE, sign(body), cookieOpts(TTL_SECONDS));
  (await cookies()).delete(PENDING);
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** After the password is right but before the second step: a short-lived note of who is signing in. */
export async function startPending(uid: string) {
  const body = `${Date.now() + PENDING_SECONDS * 1000}.${uid}.${randomBytes(9).toString("base64url")}`;
  (await cookies()).set(PENDING, sign(body), cookieOpts(PENDING_SECONDS, "/admin"));
}

export async function readPending(): Promise<string | null> {
  const p = unsign((await cookies()).get(PENDING)?.value, 3);
  if (!p || !(Number(p[0]) > Date.now())) return null;
  return p[1];
}

export async function clearPending() {
  (await cookies()).delete(PENDING);
}

export async function userDisplayName(uid: string): Promise<string | null> {
  if (uid === OWNER_ID) return "Owner";
  return (await readDbShared()).users.find((u) => u.id === uid)?.name ?? null;
}

/* ---------- who is signed in ---------- */

/** The signed-in person, or null. Looked up once per request. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const p = unsign((await cookies()).get(COOKIE)?.value, 5);
  if (!p) return null;
  const [exp, gv, uv, uid] = p;
  if (!(Number(exp) > Date.now())) return null;
  const db = await readDbShared();
  if (Number(gv) !== db.security.sessionVersion) return null;
  if (uid === OWNER_ID) return { id: OWNER_ID, name: "Owner", username: OWNER_ID, role: "owner" };
  const u = db.users.find((x) => x.id === uid);
  if (!u || !u.active || Number(uv) !== u.sessionVersion) return null;
  return { id: u.id, name: u.name, username: u.username, role: u.role };
});

export async function isAdmin(): Promise<boolean> {
  return (await currentUser()) !== null;
}

/** Anyone signed in. Prefer requirePermission, which also checks what they may do. */
export async function requireAdmin(): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) redirect("/admin/login");
  return u;
}

/** Call at the top of every admin page AND every admin server action. */
export async function requirePermission(p: Permission): Promise<SessionUser> {
  const u = await requireAdmin();
  if (!can(u.role, p)) redirect(`/admin?denied=${p}`);
  return u;
}

/** For route handlers: yes or no instead of a redirect. */
export async function hasPermission(p: Permission): Promise<boolean> {
  const u = await currentUser();
  return !!u && can(u.role, p);
}

/** For route handlers: true when the request comes from this site itself (blocks cross-site form posts). */
export async function sameOrigin(req: Request): Promise<boolean> {
  const origin = req.headers.get("origin");
  if (!origin) return true; // same-origin fetches from older browsers omit it; the SameSite=Strict cookie still protects
  const host = (await headers()).get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
