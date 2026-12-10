"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { createStaff, deleteStaff, disableTotp, setStaffActive, setStaffPassword, setStaffRole, signOutStaff, UserError } from "@/lib/users";
import type { ActionState } from "./actions";

const role = (v: FormDataEntryValue | null) => (v === "manager" ? "manager" : "staff");
const done = () => revalidatePath("/admin/team");

/** Every action here is owner-only and re-checked on the server. */
export async function addStaffAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("team");
  try {
    const u = await createStaff({ name: String(fd.get("name") ?? ""), username: String(fd.get("username") ?? ""), role: role(fd.get("role")), password: String(fd.get("password") ?? "") });
    await audit("Team member added", `${u.name} (${u.username}, ${u.role})`);
    done();
    return { ok: true, message: `${u.name} can now sign in with the name “${u.username}” and the password you set. Give it to them privately.` };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    throw err;
  }
}

async function run(fn: () => Promise<void>, label: string, detail: string): Promise<ActionState> {
  try {
    await fn();
    await audit(label, detail);
    done();
    return { ok: true, message: "Done." };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    throw err;
  }
}

export async function resetStaffPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("team");
  const id = String(fd.get("id") ?? "");
  const r = await run(() => setStaffPassword(id, String(fd.get("password") ?? "")), "Team password reset", id);
  return r.ok ? { ok: true, message: "New password set. They are signed out everywhere." } : r;
}

export async function setStaffActiveAction(fd: FormData) {
  await requirePermission("team");
  const id = String(fd.get("id") ?? "");
  const active = fd.get("active") === "true";
  await run(() => setStaffActive(id, active), active ? "Team member re-enabled" : "Team member switched off", id);
}

export async function setStaffRoleAction(fd: FormData) {
  await requirePermission("team");
  const id = String(fd.get("id") ?? "");
  const r = role(fd.get("role"));
  await run(() => setStaffRole(id, r), "Team role changed", `${id} → ${r}`);
}

export async function signOutStaffAction(fd: FormData) {
  await requirePermission("team");
  const id = String(fd.get("id") ?? "");
  await run(() => signOutStaff(id), "Team member signed out", id);
}

export async function resetStaffTwoStepAction(fd: FormData) {
  await requirePermission("team");
  const id = String(fd.get("id") ?? "");
  await run(async () => {
    await disableTotp(id);
    await signOutStaff(id);
  }, "Team two-step reset", id);
}

export async function deleteStaffAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("team");
  const id = String(fd.get("id") ?? "");
  const r = await run(() => deleteStaff(id, String(fd.get("confirm") ?? "")), "Team member deleted", id);
  return r.ok ? { ok: true, message: "Team member deleted." } : r;
}
