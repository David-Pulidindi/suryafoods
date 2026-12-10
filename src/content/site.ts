/** Fixed site structure. Editable wording lives in Settings (Admin → Content / Settings). */

/** The public address. SITE_URL (read when the server starts) wins over NEXT_PUBLIC_SITE_URL (fixed at build). */
export const SITE_URL = (process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "https://surya3startea.com").replace(/\/$/, "");

export const nav = [
  { href: "/", label: "Home" },
  { href: "/store", label: "Store" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/track", label: "Track order" },
];

export const policyPages = {
  privacy: { title: "Privacy policy" },
  terms: { title: "Terms and conditions" },
  "shipping-returns": { title: "Shipping and returns" },
} as const;

export type PolicySlug = keyof typeof policyPages;
