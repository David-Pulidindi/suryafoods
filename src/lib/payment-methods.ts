/** Payment options shown at checkout. Client-safe (no secrets, no server code). */
export const paymentMethods = [
  {
    id: "manual" as const,
    label: "Pay when we confirm your order",
    help: "Surya Foods will call you to confirm the order, the delivery charge and how to pay. No payment is taken on this website.",
  },
];
