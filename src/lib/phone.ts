/** Phone helpers. Pure and safe to use on the client and the server. */

/** Reduce any Indian mobile number input to 10 digits (drops +91 / 0). */
export function normalizePhone(input: string): string {
  let d = input.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
}

export const isValidMobile = (input: string) => /^[6-9]\d{9}$/.test(normalizePhone(input));

/** Digits including country code for wa.me links, or "" if the number isn't usable. */
export function waDigits(input: string): string {
  const d = input.replace(/\D/g, "");
  if (d.length === 10) return "91" + d;
  if (d.length >= 11 && d.length <= 15) return d;
  return "";
}

/** Click-to-chat link. With no number it lets the sender pick the contact. */
export function waLink(number: string, text = ""): string {
  const d = waDigits(number);
  const q = text ? `?text=${encodeURIComponent(text)}` : "";
  return d ? `https://wa.me/${d}${q}` : `https://wa.me/${q}`;
}

export const telHref = (phone: string) => `tel:+${waDigits(phone) || phone.replace(/\D/g, "")}`;
