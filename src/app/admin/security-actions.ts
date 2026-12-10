"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { endSession, requireAdmin, setAdminPassword, signOutEverywhere, startSession, verifyUserPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { beginTotpSetup, confirmTotpSetup, disableTotp, OWNER_ID, setStaffPassword, signOutStaff, UserError } from "@/lib/users";
import type { ActionState } from "./actions";

export async function changePasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const rl = rateLimit(`pw:${clientIp(await headers())}`, 6, 15 * 60_000);
  if (!rl.ok) return { error: "Too many tries. Please wait a few minutes." };
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const again = String(fd.get("again") ?? "");
  if (!(await verifyUserPassword(user.id, current))) {
    await audit("Password change refused", "wrong current password");
    return { error: "Your current password isn’t right." };
  }
  if (next.length < 12) return { error: "Use at least 12 characters.", fieldErrors: { next: "Longer is stronger. A few words plus numbers works well." } };
  if (next.length > 200) return { error: "That password is too long." };
  if (next !== again) return { error: "The two new passwords don’t match." };
  if (next === current) return { error: "Choose a password you haven’t used before." };
  if (user.id === OWNER_ID) await setAdminPassword(next);
  else await setStaffPassword(user.id, next);
  await startSession(user.id); // keep this browser signed in; every other sign-in is ended
  await audit("Password changed", "all other sign-ins ended");
  return { ok: true, message: "Password changed. Every other sign-in has been ended." };
}

export async function signOutEverywhereAction() {
  const user = await requireAdmin();
  await audit(user.id === OWNER_ID ? "Signed out everywhere (everyone)" : "Signed out everywhere");
  if (user.id === OWNER_ID) await signOutEverywhere();
  else await signOutStaff(user.id);
  await endSession();
  redirect("/admin/login");
}

/* ---------- two-step sign-in ---------- */

export async function startTwoStepAction() {
  const user = await requireAdmin();
  try {
    await beginTotpSetup(user.id);
  } catch {
    /* already on */
  }
  revalidatePath("/admin/security");
}

export async function cancelTwoStepAction() {
  const user = await requireAdmin();
  const { totpEnabled } = await import("@/lib/users");
  if (!(await totpEnabled(user.id))) await disableTotp(user.id);
  revalidatePath("/admin/security");
}

export async function confirmTwoStepAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const rl = rateLimit(`2fa-setup:${user.id}`, 8, 15 * 60_000);
  if (!rl.ok) return { error: "Too many tries. Please wait a few minutes." };
  try {
    const codes = await confirmTotpSetup(user.id, String(fd.get("code") ?? ""));
    await audit("Two-step sign-in turned on");
    // No revalidate here: the page must keep showing the recovery codes until the person says they saved them.
    return { ok: true, message: "Two-step sign-in is on. Save these recovery codes now; they are shown only once.", codes };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    throw err;
  }
}

export async function disableTwoStepAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const rl = rateLimit(`2fa-off:${user.id}`, 6, 15 * 60_000);
  if (!rl.ok) return { error: "Too many tries. Please wait a few minutes." };
  if (!(await verifyUserPassword(user.id, String(fd.get("current") ?? "")))) return { error: "Your password isn’t right." };
  await disableTotp(user.id);
  await audit("Two-step sign-in turned off");
  revalidatePath("/admin/security");
  return { ok: true, message: "Two-step sign-in is off." };
}
