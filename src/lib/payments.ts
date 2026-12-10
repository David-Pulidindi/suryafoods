import "server-only";
import type { Order, PaymentStatus } from "./types";

/**
 * Payment integration seam.
 *
 * No payment gateway has been chosen yet, so NO online payment happens today. Orders are created
 * with paymentStatus "pending" and Surya Foods confirms payment with the customer directly; the admin
 * then marks the order paid by hand. Nothing in the app marks an order "paid" automatically.
 *
 * When a gateway (Razorpay, PhonePe, Cashfree, ...) is chosen, implement `PaymentProvider`:
 *   1. initiate()  – create the gateway order for an ALREADY-CREATED order and return what the
 *                    browser needs (redirect URL or checkout payload). Amount comes from order.totalPaise.
 *   2. verify()    – called from the gateway's signed webhook (and on return) to confirm the payment
 *                    server-side. Verify the signature, then update the order's paymentStatus.
 *   3. Never mark an order paid because the browser reached a "success" URL.
 */

export type PaymentInitiation =
  | { kind: "none" } // manual / pay on confirmation
  | { kind: "redirect"; url: string }
  | { kind: "client"; payload: Record<string, unknown> };

export interface PaymentVerification {
  orderId: string;
  status: PaymentStatus;
  providerRef?: string;
}

export interface PaymentProvider {
  id: string;
  label: string;
  initiate(order: Order): Promise<PaymentInitiation>;
  /** Must verify authenticity (e.g. webhook signature) and throw if it can't. */
  verify(rawBody: string, headers: Headers): Promise<PaymentVerification>;
}

export const manualProvider: PaymentProvider = {
  id: "manual",
  label: "Pay on confirmation",
  async initiate() {
    return { kind: "none" };
  },
  async verify() {
    throw new Error("Manual payments are confirmed by an administrator, not by a provider callback.");
  },
};

export { paymentMethods } from "./payment-methods";
