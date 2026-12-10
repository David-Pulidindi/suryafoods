import { z } from "zod";
import { FLAVOUR_KEYS } from "./types";
import { MAX_QTY_PER_LINE } from "./constants";
import { normalizePhone } from "./phone";

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const cartLineSchema = z.object({
  productId: z.string().min(1).max(64),
  variantId: z.string().min(1).max(64),
  qty: z.number().int().min(1).max(1000),
});

export const linesSchema = z.array(cartLineSchema).min(1, "Your cart is empty").max(30);

export const checkoutSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80, "Name is too long"),
  phone: z
    .string()
    .trim()
    .transform(normalizePhone)
    .refine((v) => /^[6-9]\d{9}$/.test(v), "Enter a valid 10-digit mobile number"),
  email: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => v || undefined)
    .refine((v) => !v || emailRe.test(v), "Enter a valid email address"),
  line1: z.string().trim().min(5, "Enter your house / street address").max(160, "Address is too long"),
  line2: z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform((v) => v || undefined),
  city: z.string().trim().min(2, "Enter your city or town").max(60),
  state: z.string().trim().min(2, "Enter your state").max(60),
  pin: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit PIN code"),
  notes: z
    .string()
    .trim()
    .max(300, "Notes can be up to 300 characters")
    .optional()
    .transform((v) => v || undefined),
  paymentMethod: z.literal("manual"),
  whatsappOptIn: z
    .union([z.boolean(), z.literal("on")])
    .optional()
    .transform((v) => v === true || v === "on"),
  lines: linesSchema,
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const enquirySchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  contact: z
    .string()
    .trim()
    .min(5, "Enter a phone number or email")
    .max(120)
    .refine((v) => emailRe.test(v) || /^[6-9]\d{9}$/.test(normalizePhone(v)), "Enter a valid phone number or email"),
  type: z.enum(["general", "bulk", "product"]),
  message: z.string().trim().min(10, "Tell us a little more (at least 10 characters)").max(1500, "Message is too long"),
  productSlug: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => v || undefined),
  /** Honeypot: real people never fill this in. */
  website: z.string().max(0).optional(),
});
export type EnquiryInput = z.infer<typeof enquirySchema>;

export const productSchema = z.object({
  name: z.string().trim().min(2, "Enter a product name").max(100),
  slug: z
    .string()
    .trim()
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens only")
    .or(z.literal("")),
  brand: z.string().trim().min(1, "Enter a brand").max(40),
  flavour: z.enum(FLAVOUR_KEYS),
  tagline: z.string().trim().max(140),
  seoTitle: z.string().trim().max(70, "Search title is too long (70 characters)").optional(),
  seoDescription: z.string().trim().max(170, "Search description is too long (170 characters)").optional(),
  hsn: z.string().trim().regex(/^(\d{4,8})?$/, "HSN is 4 to 8 digits").optional(),
  gstRateBp: z.number().int().min(0).max(2800).nullable().optional(),
  description: z.string().trim().min(10, "Add a short description").max(1200),
  flavourNote: z.string().trim().max(240),
  ingredients: z.string().trim().max(400),
  ingredientsVerified: z.boolean(),
  images: z
    .array(z.object({ src: z.string().regex(/^\/(media|images)\/[\w][\w.-]*$/, "Invalid image").refine((v) => !v.includes(".."), "Invalid image"), alt: z.string().trim().max(200) }))
    .max(8, "Use up to 8 images"),
  available: z.boolean(),
  published: z.boolean(),
  bestSeller: z.boolean(),
  recommended: z.boolean(),
  sort: z.number().int().min(0).max(9999),
  variants: z
    .array(
      z.object({
        id: z.string().min(1).max(40),
        label: z.string().trim().max(40),
        pricePaise: z.number().int().min(1).max(100_000_00).nullable(),
        stock: z.number().int().min(0).max(1_000_000).nullable(),
        costPaise: z.number().int().min(0).max(100_000_00).nullable().optional(),
      }),
    )
    .min(1, "Add at least one pack size")
    .max(8),
});
export type ProductInput = z.infer<typeof productSchema>;

/** Flatten a ZodError into { field: firstMessage }. */
export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export const MAX_QTY = MAX_QTY_PER_LINE;

export const trackSchema = z.object({
  order: z.string().trim().toUpperCase().regex(/^SF-\d{3,9}$/, "Enter your order number, like SF-1001"),
  phone: z
    .string()
    .trim()
    .transform(normalizePhone)
    .refine((v) => /^[6-9]\d{9}$/.test(v), "Enter the 10-digit mobile number used for the order"),
});

export const shipmentSchema = z.object({
  courier: z.string().trim().max(60),
  trackingNumber: z.string().trim().max(60),
  trackingUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https?:\/\//i.test(v), "Tracking link must start with http:// or https://"),
  expectedDate: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date"),
});
