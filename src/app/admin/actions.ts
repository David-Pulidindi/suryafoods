"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authenticate, clearPending, currentUser, endSession, readPending, requirePermission, startPending, startSession, userDisplayName } from "@/lib/auth";
import { consumeSecondStep, recordLogin, totpEnabled } from "@/lib/users";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { deleteProduct, ProductError, saveProduct, toggleProductFlag, updateInventory, type ProductFlag } from "@/lib/products";
import {
  issueInvoice,
  recordPayment,
  removePayment,
  setOrderDiscount,
  OrderError,
  deleteOrder,
  setOrderDelivery,
  setOrderInternalNote,
  setOrderShipment,
  setOrderStatus,
  setPaymentStatus,
} from "@/lib/orders";
import { deleteEnquiry, setEnquiryHandled } from "@/lib/enquiries";
import { deleteCustomer, updateCustomer, type DeleteMode } from "@/lib/customers";
import { audit } from "@/lib/audit";
import { setNotificationStatus } from "@/lib/notifications";
import { deleteMedia } from "@/lib/images";
import { fieldErrors, productSchema, shipmentSchema } from "@/lib/validation";
import { formatINR, rupeesToPaise } from "@/lib/format";
import { isValidGstin } from "@/lib/gst-states";
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES, type PaymentMethod } from "@/lib/types";

export interface ActionState {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** One-time data to show once, such as recovery codes. */
  codes?: string[];
}

/** Everything public reads settings/products live, but pages are cached per request tree; refresh them all. */
const refreshPublic = () => revalidatePath("/", "layout");

/* ---------- auth ---------- */

export async function loginAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ip = clientIp(await headers());
  const rl = rateLimit(`login:${ip}`, 8, 15 * 60_000);
  // A second, site-wide limit, so rotating addresses can't be used to guess the password.
  const all = rateLimit("login:all", 40, 15 * 60_000);
  if (!rl.ok || !all.ok) return { error: `Too many attempts. Try again in ${Math.ceil(Math.max(rl.retryAfterSec, all.retryAfterSec) / 60)} minute(s).` };
  const username = String(fd.get("username") ?? "").slice(0, 40);
  const user = await authenticate(username, String(fd.get("password") ?? ""));
  if (!user) {
    await new Promise((r) => setTimeout(r, 700)); // slows guessing down
    await audit("Failed sign-in", `name: ${username.trim().toLowerCase() || "owner"}`, "(not signed in)");
    return { error: "That sign-in name or password isn’t right." };
  }
  if (await totpEnabled(user.id)) {
    await startPending(user.id);
    redirect("/admin/login?step=2");
  }
  await startSession(user.id);
  await recordLogin(user.id);
  await audit("Signed in", "", user.name);
  redirect("/admin");
}

/** Second step of sign-in: the 6-digit code from the phone, or a recovery code. */
export async function secondStepAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const ip = clientIp(await headers());
  const rl = rateLimit(`2fa:${ip}`, 6, 15 * 60_000);
  if (!rl.ok) return { error: `Too many tries. Try again in ${Math.ceil(rl.retryAfterSec / 60)} minute(s).` };
  const uid = await readPending();
  if (!uid) return { error: "Your sign-in timed out. Please start again.", fieldErrors: { restart: "1" } };
  const per = rateLimit(`2fa:u:${uid}`, 6, 15 * 60_000);
  if (!per.ok) return { error: "Too many tries for this account. Try again in a few minutes." };
  const how = await consumeSecondStep(uid, String(fd.get("code") ?? "").slice(0, 20));
  const name = (await userDisplayName(uid)) ?? "Unknown";
  if (!how) {
    await new Promise((r) => setTimeout(r, 700));
    await audit("Failed 2-step code", "", name);
    return { error: "That code isn’t right, or it was already used. Wait for the next code and try again." };
  }
  await startSession(uid);
  await recordLogin(uid);
  await audit("Signed in", how === "recovery" ? "with a recovery code" : "with 2-step code", name);
  redirect("/admin");
}

export async function logoutAction() {
  await audit("Signed out");
  await endSession();
  redirect("/admin/login");
}

/* ---------- products ---------- */

function parseJson<T>(raw: FormDataEntryValue | null, fallback: T): T {
  try {
    return JSON.parse(String(raw ?? "")) as T;
  } catch {
    return fallback;
  }
}

export async function saveProductAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("catalog");
  const id = String(fd.get("id") ?? "") || null;
  const get = (k: string) => String(fd.get(k) ?? "");
  const on = (k: string) => fd.get(k) === "on";

  const ids = fd.getAll("variantId").map(String);
  const labels = fd.getAll("variantLabel").map(String);
  const prices = fd.getAll("variantPrice").map(String);
  const stocks = fd.getAll("variantStock").map(String);
  const costs = fd.getAll("variantCost").map(String);

  const variants = [];
  for (let i = 0; i < ids.length; i++) {
    const price = rupeesToPaise(prices[i] ?? "");
    if (Number.isNaN(price)) return { error: "Please fix the prices.", fieldErrors: { variants: "Enter prices as numbers, like 250 or 249.50." } };
    const stockRaw = (stocks[i] ?? "").trim();
    const stock = stockRaw === "" ? null : Number(stockRaw);
    if (stock !== null && (!Number.isInteger(stock) || stock < 0)) {
      return { error: "Please fix the stock numbers.", fieldErrors: { variants: "Stock must be a whole number, or blank if you don’t track it." } };
    }
    const cost = rupeesToPaise(costs[i] ?? "");
    if (Number.isNaN(cost)) return { error: "Please fix the cost prices.", fieldErrors: { variants: "Enter your cost as a number, like 180 or 179.50, or leave it blank." } };
    variants.push({ id: ids[i] || "v_" + Math.random().toString(16).slice(2, 8), label: labels[i] ?? "", pricePaise: price, stock, costPaise: cost });
  }

  const rateRaw = get("gstRate").trim().replace(/%$/, "");
  const rate = rateRaw === "" ? null : Math.round(Number(rateRaw) * 100);
  if (rate !== null && (!Number.isFinite(rate) || rate < 0 || rate > 2800)) return { error: "Please fix the GST rate.", fieldErrors: { gstRateBp: "Use a number from 0 to 28, like 5 or 12." } };

  const parsed = productSchema.safeParse({
    hsn: get("hsn").trim(),
    gstRateBp: rate,
    name: get("name"),
    slug: get("slug"),
    brand: get("brand"),
    flavour: get("flavour"),
    tagline: get("tagline"),
    seoTitle: get("seoTitle"),
    seoDescription: get("seoDescription"),
    description: get("description"),
    flavourNote: get("flavourNote"),
    ingredients: get("ingredients"),
    ingredientsVerified: on("ingredientsVerified"),
    images: parseJson(fd.get("images"), []),
    available: on("available"),
    published: on("published"),
    bestSeller: on("bestSeller"),
    recommended: on("recommended"),
    sort: Number(get("sort") || 100),
    variants,
  });
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };

  try {
    const product = await saveProduct(id, parsed.data);
    await audit(id ? "Product saved" : "Product created", product.name);
    refreshPublic();
    if (!id) redirect(`/admin/products/${product.id}?created=1`);
    return { ok: true, message: "Saved. The website is updated." };
  } catch (err) {
    if (err instanceof ProductError) return { error: err.message, fieldErrors: err.field ? { [err.field]: err.message } : undefined };
    throw err;
  }
}

export async function toggleFlagAction(fd: FormData) {
  await requirePermission("catalog");
  const flag = String(fd.get("flag"));
  if (!["bestSeller", "recommended", "published", "available"].includes(flag)) return;
  await toggleProductFlag(String(fd.get("id")), flag as ProductFlag).catch(() => undefined);
  refreshPublic();
  revalidatePath("/admin/products");
}

export async function deleteProductAction(fd: FormData) {
  await requirePermission("delete");
  await deleteProduct(String(fd.get("id"))).catch(() => undefined);
  await audit("Product deleted", String(fd.get("id")));
  refreshPublic();
  redirect("/admin/products");
}

export async function saveInventoryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("catalog");
  const pid = fd.getAll("productId").map(String);
  const vid = fd.getAll("variantId").map(String);
  const prices = fd.getAll("price").map(String);
  const stocks = fd.getAll("stock").map(String);
  const rows = [];
  for (let i = 0; i < pid.length; i++) {
    const price = rupeesToPaise(prices[i] ?? "");
    if (Number.isNaN(price)) return { error: "Please fix the prices.", fieldErrors: { [`p${i}`]: "Enter prices as numbers, like 250 or 249.50." } };
    const raw = (stocks[i] ?? "").trim();
    const stock = raw === "" ? null : Number(raw);
    if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000)) {
      return { error: "Please fix the stock numbers.", fieldErrors: { [`s${i}`]: "Stock must be a whole number, or blank if you don’t count it." } };
    }
    if (price !== null && (price < 1 || price > 100_000_00)) return { error: "A price is out of range.", fieldErrors: { [`p${i}`]: "Check the price." } };
    rows.push({ productId: pid[i], variantId: vid[i], pricePaise: price, stock });
  }
  const changed = await updateInventory(rows);
  await audit("Price & stock saved", `${changed} changed`);
  refreshPublic();
  revalidatePath("/admin/inventory");
  return { ok: true, message: changed === 0 ? "Nothing changed." : `Saved ${changed} ${changed === 1 ? "pack size" : "pack sizes"}. The website is updated.` };
}

/* ---------- orders ---------- */

function back(id: string, params: Record<string, string>): never {
  redirect(`/admin/orders/${id}?${new URLSearchParams(params)}`);
}

async function guard<T>(id: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof OrderError) back(id, { error: err.message });
    throw err;
  }
}

export async function updateOrderStatusAction(fd: FormData) {
  await requirePermission("sales");
  const id = String(fd.get("id"));
  const status = String(fd.get("status"));
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) back(id, { error: "Choose a valid status." });
  await guard(id, () => setOrderStatus(id, status as (typeof ORDER_STATUSES)[number], String(fd.get("note") ?? "")));
  await audit("Order status", `${id} → ${status}`);
  refreshPublic();
  revalidatePath("/admin", "layout");
  back(id, { ok: `Order marked ${status}.` });
}

/** Mark paid in full, or set failed / refunded / pending. Part payments go through recordPaymentAction. */
export async function updatePaymentAction(fd: FormData) {
  await requirePermission("sales");
  const id = String(fd.get("id"));
  const status = String(fd.get("paymentStatus"));
  if (!(PAYMENT_STATUSES as readonly string[]).includes(status)) back(id, { error: "Choose a valid payment status." });
  const user = await currentUser();
  await guard(id, () => setPaymentStatus(id, status as (typeof PAYMENT_STATUSES)[number], user?.name));
  await audit("Order payment", `${id} → ${status}`);
  back(id, { ok: `Payment marked ${status}.` });
}

export async function recordPaymentAction(fd: FormData) {
  const user = await requirePermission("sales");
  const id = String(fd.get("id"));
  const amount = rupeesToPaise(String(fd.get("amount") ?? ""));
  const method = String(fd.get("method"));
  if (amount === null || Number.isNaN(amount)) back(id, { error: "Enter the amount received, like 500 or 250.50." });
  if (!(PAYMENT_METHODS as readonly string[]).includes(method)) back(id, { error: "Choose how it was paid." });
  await guard(id, () => recordPayment(id, { amountPaise: amount as number, method: method as PaymentMethod, reference: String(fd.get("reference") ?? "") }, user.name));
  await audit("Payment received", `${id}: ${formatINR(amount as number)} by ${method}`);
  revalidatePath("/admin", "layout");
  back(id, { ok: "Payment recorded." });
}

export async function removePaymentAction(fd: FormData) {
  await requirePermission("sales");
  const id = String(fd.get("id"));
  await guard(id, () => removePayment(id, String(fd.get("paymentId"))));
  await audit("Payment removed", id);
  revalidatePath("/admin", "layout");
  back(id, { ok: "Payment removed." });
}

export async function setDiscountAction(fd: FormData) {
  await requirePermission("sales");
  const id = String(fd.get("id"));
  const paise = rupeesToPaise(String(fd.get("discount") ?? ""));
  if (Number.isNaN(paise)) back(id, { error: "Enter the discount as a number, like 50." });
  await guard(id, () => setOrderDiscount(id, paise ?? 0));
  await audit("Discount set", `${id}: ${paise === null ? "none" : formatINR(paise)}`);
  back(id, { ok: paise ? "Discount applied." : "Discount removed." });
}

export async function issueInvoiceAction(fd: FormData) {
  await requirePermission("sales");
  const id = String(fd.get("id"));
  const order = await guard(id, () => issueInvoice(id));
  await audit("Invoice issued", `${order.invoice?.number} for ${id}`);
  back(id, { ok: `Invoice ${order.invoice?.number} issued.` });
}

export async function setDeliveryAction(fd: FormData) {
  await requirePermission("sales");
  const id = String(fd.get("id"));
  const paise = rupeesToPaise(String(fd.get("delivery") ?? ""));
  if (Number.isNaN(paise) || (paise !== null && paise > 50_000_00)) back(id, { error: "Enter the delivery charge as a number, like 60. Leave it blank to confirm later." });
  await guard(id, () => setOrderDelivery(id, paise));
  back(id, { ok: paise === null ? "Delivery charge cleared." : "Delivery charge saved." });
}

export async function saveShipmentAction(fd: FormData) {
  await requirePermission("sales");
  const id = String(fd.get("id"));
  const parsed = shipmentSchema.safeParse({
    courier: fd.get("courier") ?? "",
    trackingNumber: fd.get("trackingNumber") ?? "",
    trackingUrl: fd.get("trackingUrl") ?? "",
    expectedDate: fd.get("expectedDate") ?? "",
  });
  if (!parsed.success) back(id, { error: Object.values(fieldErrors(parsed.error))[0] ?? "Check the shipping details." });
  await guard(id, () => setOrderShipment(id, parsed.data));
  back(id, { ok: "Shipping details saved. They now show on the customer’s order page." });
}

export async function saveOrderNoteAction(fd: FormData) {
  await requirePermission("sales");
  const id = String(fd.get("id"));
  await guard(id, () => setOrderInternalNote(id, String(fd.get("internalNote") ?? "").slice(0, 1000)));
  back(id, { ok: "Private note saved." });
}

/* ---------- customers ---------- */

const customerSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(80),
  email: z
    .string()
    .trim()
    .max(120)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address"),
  notes: z.string().trim().max(2000, "Notes are too long"),
  tags: z.string().max(300),
});

export async function updateCustomerAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("sales");
  const parsed = customerSchema.safeParse({ name: fd.get("name") ?? "", email: fd.get("email") ?? "", notes: fd.get("notes") ?? "", tags: fd.get("tags") ?? "" });
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const gstin = String(fd.get("gstin") ?? "").trim().toUpperCase();
  if (gstin && !isValidGstin(gstin)) return { error: "That GSTIN doesn’t look right. It is 15 letters and numbers, like 37ABCDE1234F1Z5.", fieldErrors: { gstin: "Check the GSTIN." } };
  const limit = rupeesToPaise(String(fd.get("creditLimit") ?? ""));
  if (Number.isNaN(limit)) return { error: "Enter the credit limit as a number, or leave it blank.", fieldErrors: { creditLimit: "Use numbers only." } };
  const tags = [...new Set(parsed.data.tags.split(",").map((t) => t.trim()).filter(Boolean).map((t) => t.slice(0, 24)))].slice(0, 10);
  try {
    await updateCustomer(String(fd.get("id")), {
      name: parsed.data.name,
      email: parsed.data.email,
      notes: parsed.data.notes,
      tags,
      whatsappOptIn: fd.get("whatsappOptIn") === "on",
      gstin,
      company: String(fd.get("company") ?? "").trim().slice(0, 80),
      type: fd.get("type") === "wholesale" ? "wholesale" : "retail",
      creditLimitPaise: limit,
    });
  } catch {
    return { error: "This customer no longer exists." };
  }
  revalidatePath("/admin/customers");
  return { ok: true, message: "Customer saved." };
}

/* ---------- messages (WhatsApp outbox) ---------- */

export async function setMessageStatusAction(fd: FormData) {
  await requirePermission("sales");
  const status = String(fd.get("status"));
  if (!["queued", "sent", "skipped"].includes(status)) return;
  await setNotificationStatus(String(fd.get("id")), status as "queued" | "sent" | "skipped");
  revalidatePath("/admin", "layout");
}

/* ---------- media ---------- */

export async function deleteMediaAction(fd: FormData) {
  await requirePermission("catalog");
  await deleteMedia(String(fd.get("name") ?? ""));
  revalidatePath("/admin/media");
}

/* ---------- enquiries ---------- */

export async function enquiryHandledAction(fd: FormData) {
  await requirePermission("sales");
  await setEnquiryHandled(String(fd.get("id")), fd.get("handled") === "true");
  revalidatePath("/admin", "layout");
}

/* ---------- deleting (always confirmed by typing the name or number; checked again here) ---------- */

export async function deleteCustomerAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("delete");
  const id = String(fd.get("id") ?? "");
  const mode: DeleteMode = fd.get("mode") === "delete-orders" ? "delete-orders" : "keep-orders";
  try {
    const { orders } = await deleteCustomer(id, String(fd.get("confirm") ?? ""), mode);
    await audit("Customer deleted", `${id}, ${mode}, ${orders} orders`);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn’t delete this customer." };
  }
  refreshPublic();
  revalidatePath("/admin", "layout");
  redirect("/admin/customers?deleted=1");
}

export async function deleteOrderAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("delete");
  const id = String(fd.get("id") ?? "");
  try {
    await deleteOrder(id, String(fd.get("confirm") ?? ""));
    await audit("Order deleted", id);
  } catch (err) {
    return { error: err instanceof OrderError ? err.message : "Couldn’t delete this order." };
  }
  refreshPublic();
  revalidatePath("/admin", "layout");
  redirect("/admin/orders?deleted=1");
}

export async function deleteEnquiryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("delete");
  const id = String(fd.get("id") ?? "");
  if (String(fd.get("confirm") ?? "").trim().toLowerCase() !== "delete") return { error: "Type DELETE to confirm." };
  await deleteEnquiry(id);
  await audit("Enquiry deleted", id);
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Enquiry deleted." };
}
