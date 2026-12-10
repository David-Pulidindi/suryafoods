import "server-only";
import { readDbShared } from "./db";

/** Small counters shown as badges in the admin sidebar. */
export async function adminCounts() {
  const db = await readDbShared();
  return {
    newOrders: db.orders.filter((o) => o.status === "new").length,
    queuedMessages: db.notifications.filter((n) => n.status === "queued").length,
    openEnquiries: db.enquiries.filter((e) => !e.handled).length,
  };
}
