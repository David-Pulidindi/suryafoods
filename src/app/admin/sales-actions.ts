"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { createSale } from "@/lib/sales";
import { OrderError } from "@/lib/errors";
import { createCustomer, receiveCustomerPayment } from "@/lib/customers";
import { addExpense, deleteExpense, ExpenseError } from "@/lib/expenses";
import { formatINR, rupeesToPaise } from "@/lib/format";
import { isValidGstin } from "@/lib/gst-states";
import { normalizePhone } from "@/lib/phone";
import { CHANNELS, PAYMENT_METHODS } from "@/lib/types";
import { fieldErrors } from "@/lib/validation";
import type { ActionState } from "./actions";

const paise = z.number().int().min(0).max(100_00_00_000);
const phoneOpt = z
  .string()
  .trim()
  .max(20)
  .transform((v) => (v ? normalizePhone(v) : ""))
  .refine((v) => v === "" || /^[6-9]\d{9}$/.test(v), "Enter a valid 10-digit mobile number, or leave it blank");
const text = (n: number) => z.string().trim().max(n);

const saleSchema = z.object({
  channel: z.enum(CHANNELS.filter((c) => c !== "website") as ["counter", "phone", "wholesale", "other"]),
  customer: z.object({
    name: text(80),
    phone: phoneOpt,
    email: text(120).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address"),
    gstin: text(15).transform((v) => v.toUpperCase()).refine((v) => v === "" || isValidGstin(v), "That GSTIN doesn’t look right"),
    company: text(80),
    line1: text(160),
    line2: text(160),
    city: text(60),
    state: text(60),
    pin: z.string().trim().refine((v) => v === "" || /^[1-9]\d{5}$/.test(v), "Enter a valid 6-digit PIN code"),
  }),
  lines: z
    .array(z.object({ productId: z.string().min(1).max(64), variantId: z.string().min(1).max(64), qty: z.number().int().min(1).max(100_000), unitPricePaise: z.number().int().min(1).max(10_00_000_00).nullable() }))
    .min(1, "Add at least one item")
    .max(40),
  discountPaise: paise,
  deliveryPaise: paise,
  inclusive: z.boolean(),
  payment: z.object({ amountPaise: paise, method: z.enum(PAYMENT_METHODS), reference: text(60) }),
  handedOver: z.boolean(),
  notes: text(300),
  internalNote: text(1000),
});

/** A sale made at the counter, by phone or to a trader. The browser sends what was typed; the server prices, taxes and checks everything again. */
export async function createSaleAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePermission("sales");
  let raw: unknown;
  try {
    raw = JSON.parse(String(fd.get("payload") ?? ""));
  } catch {
    return { error: "Something went wrong reading the form. Please refresh and try again." };
  }
  const parsed = saleSchema.safeParse(raw);
  if (!parsed.success) {
    const fe = Object.fromEntries(Object.entries(fieldErrors(parsed.error)));
    return { error: Object.values(fe)[0] ?? "Please check the details.", fieldErrors: fe };
  }
  const d = parsed.data;
  try {
    const order = await createSale(
      {
        channel: d.channel,
        customer: d.customer,
        lines: d.lines,
        discountPaise: d.discountPaise,
        deliveryPaise: d.deliveryPaise,
        inclusive: d.inclusive,
        payment: d.payment.amountPaise > 0 ? d.payment : null,
        handedOver: d.handedOver,
        notes: d.notes,
        internalNote: d.internalNote,
      },
      user.name,
    );
    await audit("Sale made", `${order.id} · ${order.invoice?.number} · ${formatINR(order.totalPaise)}`);
    revalidatePath("/admin", "layout");
    revalidatePath("/", "layout");
    redirect(`/admin/orders/${order.id}?ok=${encodeURIComponent(`Sale saved. Invoice ${order.invoice?.number}.`)}`);
  } catch (err) {
    if (err instanceof OrderError) return { error: err.message };
    throw err;
  }
}

/* ---------- customers ---------- */

const customerSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(80),
  phone: z.string().trim().transform(normalizePhone).refine((v) => /^[6-9]\d{9}$/.test(v), "Enter a valid 10-digit mobile number"),
  email: text(120).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address"),
  company: text(80),
  gstin: text(15).transform((v) => v.toUpperCase()).refine((v) => v === "" || isValidGstin(v), "That GSTIN doesn’t look right. It is 15 letters and numbers, like 37ABCDE1234F1Z5"),
  type: z.enum(["retail", "wholesale"]),
  line1: text(160),
  city: text(60),
  state: text(60),
  pin: z.string().trim().refine((v) => v === "" || /^[1-9]\d{5}$/.test(v), "Enter a valid 6-digit PIN code"),
  notes: text(2000),
});

export async function createCustomerAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("sales");
  const get = (k: string) => String(fd.get(k) ?? "");
  const parsed = customerSchema.safeParse({ name: get("name"), phone: get("phone"), email: get("email"), company: get("company"), gstin: get("gstin"), type: get("type") === "wholesale" ? "wholesale" : "retail", line1: get("line1"), city: get("city"), state: get("state"), pin: get("pin"), notes: get("notes") });
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const limit = rupeesToPaise(get("creditLimit"));
  if (Number.isNaN(limit)) return { error: "Enter the credit limit as a number, or leave it blank.", fieldErrors: { creditLimit: "Use numbers only." } };
  const d = parsed.data;
  const { id, existed } = await createCustomer({
    name: d.name,
    phone: d.phone,
    email: d.email || undefined,
    gstin: d.gstin || undefined,
    company: d.company || undefined,
    type: d.type,
    creditLimitPaise: limit,
    notes: d.notes || undefined,
    address: d.line1 && d.pin ? { line1: d.line1, city: d.city, state: d.state || "Andhra Pradesh", pin: d.pin } : undefined,
  });
  await audit(existed ? "Customer updated (existing number)" : "Customer added", d.name);
  revalidatePath("/admin/customers");
  redirect(`/admin/customers/${id}`);
}

export async function receiveCustomerPaymentAction(fd: FormData) {
  const user = await requirePermission("sales");
  const id = String(fd.get("id") ?? "");
  const amount = rupeesToPaise(String(fd.get("amount") ?? ""));
  const method = String(fd.get("method") ?? "");
  const back = (params: Record<string, string>): never => redirect(`/admin/customers/${id}?${new URLSearchParams(params)}`);
  if (amount === null || Number.isNaN(amount)) back({ error: "Enter the amount received, like 500 or 250.50." });
  if (!(PAYMENT_METHODS as readonly string[]).includes(method)) back({ error: "Choose how it was paid." });
  try {
    const r = await receiveCustomerPayment(id, { amountPaise: amount as number, method: method as (typeof PAYMENT_METHODS)[number], reference: String(fd.get("reference") ?? "").slice(0, 60) }, user.name);
    await audit("Payment received from customer", `${id}: ${formatINR(amount as number)} against ${r.applied.map((a) => a.orderId).join(", ")}`);
    revalidatePath("/admin", "layout");
    back({ ok: `Received ${formatINR(amount as number)}. It settled ${r.applied.map((a) => a.orderId).join(", ")}.` });
  } catch (err) {
    if (err instanceof OrderError) back({ error: err.message });
    throw err;
  }
}

/* ---------- expenses ---------- */

export async function addExpenseAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePermission("accounts");
  const get = (k: string) => String(fd.get(k) ?? "");
  const amount = rupeesToPaise(get("amount"));
  if (amount === null || Number.isNaN(amount)) return { error: "Enter the amount, like 1200 or 450.50.", fieldErrors: { amount: "Use numbers only." } };
  const method = get("method");
  if (!(PAYMENT_METHODS as readonly string[]).includes(method)) return { error: "Choose how it was paid." };
  try {
    const e = await addExpense({ date: get("date"), category: get("category"), description: get("description"), vendor: get("vendor"), amountPaise: amount, method: method as (typeof PAYMENT_METHODS)[number] }, user.name);
    await audit("Expense added", `${e.category}: ${formatINR(e.amountPaise)}`);
    revalidatePath("/admin/expenses");
    return { ok: true, message: `Added ${formatINR(e.amountPaise)} for ${e.category}.` };
  } catch (err) {
    if (err instanceof ExpenseError) return { error: err.message };
    throw err;
  }
}

export async function deleteExpenseAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("accounts");
  if (String(fd.get("confirm") ?? "").trim().toLowerCase() !== "delete") return { error: "Type DELETE to confirm." };
  try {
    await deleteExpense(String(fd.get("id") ?? ""));
  } catch (err) {
    if (err instanceof ExpenseError) return { error: err.message };
    throw err;
  }
  await audit("Expense deleted", String(fd.get("id")));
  revalidatePath("/admin/expenses");
  return { ok: true, message: "Expense deleted." };
}

