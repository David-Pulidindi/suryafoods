import "server-only";
import { timingSafeEqual } from "node:crypto";
import { hmac } from "./secret";
import { SITE_URL } from "@/content/site";

/** Deterministic token so a replayed (idempotent) request can return the same link. */
export const orderToken = (orderId: string) => hmac("order:" + orderId).slice(0, 32);

export function verifyOrderToken(orderId: string, token: string | undefined): boolean {
  if (!token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(orderToken(orderId));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Relative private link to an order page. */
export const orderPath = (orderId: string) => `/order/${orderId}?t=${orderToken(orderId)}`;
/** Full private link, for messages. */
export const orderUrl = (orderId: string) => `${SITE_URL}${orderPath(orderId)}`;
