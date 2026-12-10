import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { mutate, readDbShared } from "./db";
import { hashPassword } from "./password";
import { newRecoveryCodes, newTotpSecret, normalizeRecovery, verifyTotp } from "./totp";
import { openSecret, sealSecret } from "./vault";
import type { DB, Role, StaffUser, TotpState } from "./types";

export class UserError extends Error {}

export const OWNER_ID = "owner";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export const listStaff = async (): Promise<readonly StaffUser[]> => (await readDbShared()).users;

export function validatePassword(pw: string): string | null {
  if (pw.length < 12) return "Use at least 12 characters.";
  if (pw.length > 200) return "That password is too long.";
  return null;
}

export async function createStaff(input: { name: string; username: string; role: Exclude<Role, "owner">; password: string }): Promise<StaffUser> {
  const username = input.username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,24}$/.test(username)) throw new UserError("Sign-in name: 3 to 24 letters, numbers, dots or dashes.");
  if (username === OWNER_ID) throw new UserError("That sign-in name is reserved.");
  const bad = validatePassword(input.password);
  if (bad) throw new UserError(bad);
  const name = input.name.trim();
  if (name.length < 2 || name.length > 60) throw new UserError("Enter the person’s name.");
  const hash = hashPassword(input.password);
  return mutate((db) => {
    if (db.users.some((u) => u.username === username)) throw new UserError("That sign-in name is already taken.");
    const u: StaffUser = { id: "u_" + randomBytes(5).toString("hex"), name, username, role: input.role, passwordHash: hash, active: true, sessionVersion: 1, createdAt: new Date().toISOString() };
    db.users.push(u);
    return u;
  });
}

const find = (db: DB, id: string) => {
  const u = db.users.find((x) => x.id === id);
  if (!u) throw new UserError("This person no longer exists.");
  return u;
};

export async function setStaffPassword(id: string, password: string): Promise<void> {
  const bad = validatePassword(password);
  if (bad) throw new UserError(bad);
  const hash = hashPassword(password);
  await mutate((db) => {
    const u = find(db, id);
    u.passwordHash = hash;
    u.sessionVersion += 1;
  });
}

export async function setStaffActive(id: string, active: boolean): Promise<void> {
  await mutate((db) => {
    const u = find(db, id);
    u.active = active;
    u.sessionVersion += 1;
  });
}

export async function setStaffRole(id: string, role: Exclude<Role, "owner">): Promise<void> {
  await mutate((db) => {
    const u = find(db, id);
    u.role = role;
    u.sessionVersion += 1;
  });
}

export async function signOutStaff(id: string): Promise<void> {
  await mutate((db) => {
    find(db, id).sessionVersion += 1;
  });
}

export async function deleteStaff(id: string, typed: string): Promise<void> {
  await mutate((db) => {
    const u = find(db, id);
    if (typed.trim().toLowerCase() !== u.username) throw new UserError("The sign-in name you typed doesn’t match.");
    db.users = db.users.filter((x) => x.id !== id);
  });
}

export async function recordLogin(id: string): Promise<void> {
  if (id === OWNER_ID) return;
  await mutate((db) => {
    const u = db.users.find((x) => x.id === id);
    if (u) u.lastLoginAt = new Date().toISOString();
  });
}

/* ---------- two-step sign-in ---------- */

const getTotp = (db: DB, uid: string): TotpState | undefined => (uid === OWNER_ID ? db.security.totp : db.users.find((u) => u.id === uid)?.totp);
const putTotp = (db: DB, uid: string, t: TotpState | undefined) => {
  if (uid === OWNER_ID) db.security.totp = t;
  else find(db, uid).totp = t;
};

export const totpEnabled = async (uid: string) => !!getTotp(await readDbShared(), uid)?.enabled;

/** Start setting up: makes a fresh secret (not active until a code from the phone is confirmed). */
export async function beginTotpSetup(uid: string): Promise<string> {
  const secret = newTotpSecret();
  await mutate((db) => {
    if (getTotp(db, uid)?.enabled) throw new UserError("Two-step sign-in is already on.");
    putTotp(db, uid, { secretEnc: sealSecret(secret), enabled: false, lastStep: 0, recovery: [] });
  });
  return secret;
}

export async function pendingTotpSecret(uid: string): Promise<string | null> {
  const t = getTotp(await readDbShared(), uid);
  return t && !t.enabled ? openSecret(t.secretEnc) : null;
}

/** Turn it on once the person proves their phone shows the right code. Returns the one-time recovery codes. */
export async function confirmTotpSetup(uid: string, code: string): Promise<string[]> {
  return mutate((db) => {
    const t = getTotp(db, uid);
    if (!t || t.enabled) throw new UserError("Start the setup again.");
    const step = verifyTotp(openSecret(t.secretEnc), code, 0);
    if (step === null) throw new UserError("That code isn’t right. Check the code on your phone and try again.");
    const codes = newRecoveryCodes();
    putTotp(db, uid, { ...t, enabled: true, lastStep: step, recovery: codes.map((c) => sha(normalizeRecovery(c))) });
    return codes;
  });
}

export async function disableTotp(uid: string): Promise<void> {
  await mutate((db) => putTotp(db, uid, undefined));
}

/** Check a code at sign-in: a current app code, or an unused recovery code (which then stops working). */
export async function consumeSecondStep(uid: string, input: string): Promise<"code" | "recovery" | null> {
  return mutate((db) => {
    const t = getTotp(db, uid);
    if (!t?.enabled) return null;
    const step = verifyTotp(openSecret(t.secretEnc), input, t.lastStep);
    if (step !== null) {
      t.lastStep = step;
      return "code" as const;
    }
    const h = sha(normalizeRecovery(input));
    if (normalizeRecovery(input).length === 10 && t.recovery.includes(h)) {
      t.recovery = t.recovery.filter((x) => x !== h);
      return "recovery" as const;
    }
    return null;
  });
}

export async function recoveryCodesLeft(uid: string): Promise<number> {
  return getTotp(await readDbShared(), uid)?.recovery.length ?? 0;
}
