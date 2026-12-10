"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { findOrderForTracking, orderPath } from "@/lib/orders";
import { trackSchema, fieldErrors } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export interface TrackState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

/** Customer lookup: order number + the mobile number used on the order. Rate-limited; the same message for every miss. */
export async function trackOrderAction(_prev: TrackState, fd: FormData): Promise<TrackState> {
  const rl = rateLimit(`track:${clientIp(await headers())}`, 12, 10 * 60_000);
  if (!rl.ok) return { error: "Too many tries. Please wait a few minutes and try again." };
  const parsed = trackSchema.safeParse({ order: String(fd.get("order") ?? ""), phone: String(fd.get("phone") ?? "") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const order = await findOrderForTracking(parsed.data.order, parsed.data.phone);
  if (!order) return { error: "We couldn’t find an order with that number and mobile number. Please check both and try again." };
  redirect(orderPath(order.id));
}
