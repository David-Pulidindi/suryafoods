"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { saveSettings } from "@/lib/settings";
import { fieldErrors } from "@/lib/validation";
import { rupeesToPaise } from "@/lib/format";
import { waDigits } from "@/lib/phone";
import { isValidGstin, GST_STATES } from "@/lib/gst-states";
import { cleanPrefix } from "@/lib/billing";
import { getSettings } from "@/lib/settings";
import { MESSAGE_KINDS, type MessageKind } from "@/lib/types";
import type { ActionState } from "./actions";

const refresh = () => {
  revalidatePath("/", "layout");
};

const get = (fd: FormData, k: string) => String(fd.get(k) ?? "");

/** Read rows posted by RowsEditor ("name.key" fields) and drop completely blank rows. */
function rows(fd: FormData, name: string, keys: string[]): Record<string, string>[] {
  const cols = keys.map((k) => fd.getAll(`${name}.${k}`).map((v) => String(v).trim()));
  const n = Math.max(0, ...cols.map((c) => c.length));
  const out: Record<string, string>[] = [];
  for (let i = 0; i < n; i++) {
    const row = Object.fromEntries(keys.map((k, j) => [k, cols[j][i] ?? ""]));
    if (Object.values(row).some(Boolean)) out.push(row);
  }
  return out;
}

const lines = (s: string) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const link = z.string().trim().max(300).refine((v) => v === "" || /^(https?:\/\/|\/)/i.test(v), "Links must start with http:// , https:// or /");
const url = z.string().trim().max(300).refine((v) => v === "" || /^https?:\/\//i.test(v), "Web links must start with http:// or https://");
const imagePath = z.string().regex(/^(\/media\/[\w.-]+|\/images\/[\w.-]+)?$/, "Invalid picture");

function bad(err: z.ZodError): ActionState {
  return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(err) };
}

function firstImage(raw: FormDataEntryValue | null): string {
  try {
    const arr = JSON.parse(String(raw ?? "[]")) as { src?: string }[];
    return arr[0]?.src ?? "";
  } catch {
    return "";
  }
}

/* ---------- Content (what visitors read) ---------- */

const contentSchema = z.object({
  announcement: z.object({ enabled: z.boolean(), text: z.string().trim().max(160, "Announcement is too long (160 characters)"), href: link }),
  hero: z.object({
    headline: z.string().trim().min(5, "Enter a headline").max(120, "Headline is too long (120 characters)"),
    subhead: z.string().trim().max(300, "Intro is too long (300 characters)"),
    primaryLabel: z.string().trim().min(1, "Enter a button label").max(30),
    secondaryLabel: z.string().trim().min(1, "Enter a button label").max(30),
  }),
  story: z.object({
    since: z.number().int().min(1800).max(2100),
    headline: z.string().trim().min(3).max(100),
    paragraphs: z.array(z.string().trim().max(900, "A story paragraph is too long")).min(1, "Add at least one story paragraph").max(6),
  }),
  founder: z.object({ name: z.string().trim().max(80), role: z.string().trim().max(80), photo: imagePath }),
  sourcing: z.array(z.object({ place: z.string().min(1, "Each origin needs a place name").max(60), region: z.string().max(60) })).max(12),
  servedAreas: z.array(z.string().max(60)).max(30),
  faqs: z.array(z.object({ q: z.string().min(1, "Each question needs text").max(160), a: z.string().min(1, "Each question needs an answer").max(800) })).max(20),
});

export async function saveContentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("content");
  const parsed = contentSchema.safeParse({
    announcement: { enabled: fd.get("announcementEnabled") === "on", text: get(fd, "announcementText"), href: get(fd, "announcementHref") },
    hero: { headline: get(fd, "heroHeadline"), subhead: get(fd, "heroSubhead"), primaryLabel: get(fd, "heroPrimary"), secondaryLabel: get(fd, "heroSecondary") },
    story: { since: Number(get(fd, "storySince")), headline: get(fd, "storyHeadline"), paragraphs: get(fd, "storyParagraphs").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean) },
    founder: { name: get(fd, "founderName"), role: get(fd, "founderRole"), photo: firstImage(fd.get("founderPhoto")) },
    sourcing: rows(fd, "sourcing", ["place", "region"]),
    servedAreas: get(fd, "servedAreas").split(/[\n,]/).map((x) => x.trim()).filter(Boolean),
    faqs: rows(fd, "faqs", ["q", "a"]),
  });
  if (!parsed.success) return bad(parsed.error);
  if (parsed.data.announcement.enabled && !parsed.data.announcement.text) return { error: "Write the announcement text, or switch the announcement off." };
  await saveSettings(parsed.data);
  await audit("Content saved");
  refresh();
  return { ok: true, message: "Saved. The website is updated." };
}

/* ---------- Policies ---------- */

const policySchema = z.object({
  privacy: z.string().trim().max(12000),
  terms: z.string().trim().max(12000),
  shipping: z.string().trim().max(12000),
  approved: z.boolean(),
});

export async function savePoliciesAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("content");
  const parsed = policySchema.safeParse({ privacy: get(fd, "privacy"), terms: get(fd, "terms"), shipping: get(fd, "shipping"), approved: fd.get("approved") === "on" });
  if (!parsed.success) return bad(parsed.error);
  if (parsed.data.approved && /\[[^\]]+\]/.test(`${parsed.data.privacy}${parsed.data.terms}${parsed.data.shipping}`)) {
    return { error: "Some text is still in [square brackets]. Replace each one with the real details before marking the policies as approved." };
  }
  await saveSettings({ policies: parsed.data });
  await audit("Policies saved", parsed.data.approved ? "approved" : "draft");
  refresh();
  return { ok: true, message: parsed.data.approved ? "Saved. The policies are now shown as final." : "Saved as a draft. The website still shows the draft notice." };
}

/* ---------- Settings (business, contact, delivery, SEO, WhatsApp wording) ---------- */

const settingsSchema = z.object({
  business: z.object({
    name: z.string().trim().min(2).max(80),
    legalName: z.string().trim().min(2).max(80),
    gstin: z.string().trim().toUpperCase().refine((v) => v === "" || isValidGstin(v), "That GSTIN doesn’t look right. It is 15 letters and numbers, like 37ABCDE1234F1Z5"),
    fssai: z.string().trim().refine((v) => v === "" || /^\d{14}$/.test(v), "FSSAI licence number is 14 digits"),
    invoiceNote: z.string().trim().max(300, "Invoice note is too long (300 characters)"),
  }),
  contact: z.object({
    phone: z.string().trim().max(30),
    email: z.string().trim().max(120).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address"),
    addressLines: z.array(z.string().max(120)).max(6),
    mapsUrl: url,
    whatsapp: z.string().trim().max(20).refine((v) => v === "" || waDigits(v) !== "", "Enter the WhatsApp number with 10 digits (or with country code)"),
    hours: z.string().trim().max(120),
  }),
  social: z.object({ facebook: url, instagram: url, youtube: url }),
  seo: z.object({ googleVerification: z.string().trim().max(120).regex(/^[\w-]*$/, "Paste only the code from Google, not the whole tag"), bingVerification: z.string().trim().max(120).regex(/^[\w-]*$/, "Paste only the code from Bing, not the whole tag"), title: z.string().trim().min(5).max(90, "Search title is too long (90 characters)"), description: z.string().trim().min(20, "Write a longer description").max(200, "Search description is too long (200 characters)") }),
  delivery: z.object({ flatChargePaise: z.number().int().min(0).max(50_000_00).nullable(), freeAbovePaise: z.number().int().min(0).max(1_000_000_00).nullable(), note: z.string().trim().max(200) }),
  messages: z.record(z.enum(MESSAGE_KINDS as [MessageKind, ...MessageKind[]]), z.string().trim().min(5, "A message can’t be empty").max(700, "A message is too long")),
});

export async function saveSettingsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("settings");
  const flat = rupeesToPaise(get(fd, "deliveryFlat"));
  const free = rupeesToPaise(get(fd, "deliveryFree"));
  if (Number.isNaN(flat) || Number.isNaN(free)) return { error: "Enter delivery amounts as numbers, like 60.", fieldErrors: { delivery: "Use numbers only." } };
  if (flat === null && free !== null) return { error: "Set the delivery charge before a free-delivery amount.", fieldErrors: { delivery: "A free-delivery amount needs a delivery charge." } };

  const whatsapp = get(fd, "whatsapp").trim();
  const parsed = settingsSchema.safeParse({
    business: { name: get(fd, "bizName"), legalName: get(fd, "legalName"), gstin: get(fd, "gstin"), fssai: get(fd, "fssai"), invoiceNote: get(fd, "invoiceNote") },
    contact: { phone: get(fd, "phone"), email: get(fd, "email"), addressLines: lines(get(fd, "addressLines")), mapsUrl: get(fd, "mapsUrl"), whatsapp, hours: get(fd, "hours") },
    social: { facebook: get(fd, "facebook"), instagram: get(fd, "instagram"), youtube: get(fd, "youtube") },
    seo: { title: get(fd, "seoTitle"), description: get(fd, "seoDescription"), googleVerification: get(fd, "googleVerification"), bingVerification: get(fd, "bingVerification") },
    delivery: { flatChargePaise: flat, freeAbovePaise: free, note: get(fd, "deliveryNote") },
    messages: Object.fromEntries(MESSAGE_KINDS.map((k) => [k, get(fd, `msg_${k}`)])),
  });
  if (!parsed.success) return bad(parsed.error);
  await saveSettings(parsed.data as Parameters<typeof saveSettings>[0]);
  await audit("Settings saved");
  refresh();
  return { ok: true, message: "Saved. The website is updated." };
}


/* ---------- Billing and GST ---------- */

const billingSchema = z.object({
  gstEnabled: z.boolean(),
  stateCode: z.string().refine((v) => GST_STATES.some((x) => x.code === v), "Choose your state"),
  defaultGstRateBp: z.number().int().min(0).max(2800, "GST rate can’t be more than 28%"),
  defaultHsn: z.string().trim().regex(/^\d{4,8}$/, "HSN is 4 to 8 digits"),
  pricesIncludeGst: z.boolean(),
  deliveryTaxable: z.boolean(),
  roundOff: z.boolean(),
  invoicePrefix: z.string().trim().min(1, "Enter an invoice prefix").max(4, "Use up to 4 letters or numbers"),
  autoInvoiceOnConfirm: z.boolean(),
  bankDetails: z.string().trim().max(300),
  upiId: z.string().trim().max(60).refine((v) => v === "" || /^[\w.-]{2,}@[\w.-]{2,}$/.test(v), "A UPI ID looks like name@bank"),
  terms: z.string().trim().max(600, "Terms are too long (600 characters)"),
  lowStock: z.number().int().min(0).max(100_000),
});

export async function saveBillingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requirePermission("settings");
  const pct = Number(get(fd, "gstRate").replace(/,/g, ""));
  if (!Number.isFinite(pct)) return { error: "Enter the GST rate as a number, like 5.", fieldErrors: { gstRate: "Use numbers only." } };
  const parsed = billingSchema.safeParse({
    gstEnabled: fd.get("gstEnabled") === "on",
    stateCode: get(fd, "stateCode"),
    defaultGstRateBp: Math.round(pct * 100),
    defaultHsn: get(fd, "defaultHsn"),
    pricesIncludeGst: get(fd, "pricesIncludeGst") !== "exclusive",
    deliveryTaxable: fd.get("deliveryTaxable") === "on",
    roundOff: fd.get("roundOff") === "on",
    invoicePrefix: cleanPrefix(get(fd, "invoicePrefix")),
    autoInvoiceOnConfirm: fd.get("autoInvoiceOnConfirm") === "on",
    bankDetails: get(fd, "bankDetails"),
    upiId: get(fd, "upiId"),
    terms: get(fd, "terms"),
    lowStock: Number(get(fd, "lowStock") || 0),
  });
  if (!parsed.success) return bad(parsed.error);
  const settings = await getSettings();
  if (parsed.data.gstEnabled && !isValidGstin(settings.business.gstin)) {
    return { error: "Add your GSTIN in Settings before switching GST on.", fieldErrors: { gstEnabled: "A valid GSTIN is needed to charge GST." } };
  }
  await saveSettings({ billing: parsed.data });
  await audit("Billing settings saved", parsed.data.gstEnabled ? "GST on" : "GST off");
  refresh();
  return { ok: true, message: "Saved. New sales use these settings; invoices already issued don’t change." };
}
