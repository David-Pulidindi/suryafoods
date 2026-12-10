import "server-only";
import { mutate, readDb } from "./db";
import { newId } from "./db-core";
import { orderUrl } from "./order-token";
import { renderTemplate, settingsFromDb } from "./settings-core";
import { formatINR } from "./format";
import type { DB, MessageKind, Notification, Order } from "./types";

/**
 * Message outbox (WhatsApp-ready).
 *
 * Every order event writes a ready-to-send message here, using the wording from Settings.
 * Today the team opens each message in WhatsApp with one click (Admin → Messages).
 * To automate later: read rows where status === "queued", send them with the WhatsApp Business API,
 * then set status to "sent". Nothing else in the app needs to change.
 */
export function queueOrderMessage(db: DB, order: Order, kind: MessageKind): Notification {
  const settings = settingsFromDb(db);
  const s = order.shipment;
  const shipmentText = s
    ? [s.courier && `Courier: ${s.courier}.`, s.trackingNumber && `Tracking no: ${s.trackingNumber}.`, s.expectedDate && `Expected by ${s.expectedDate}.`]
        .filter(Boolean)
        .join(" ")
    : "";
  const message = renderTemplate(settings.messages[kind], {
    name: order.customer.name.split(" ")[0],
    order: order.id,
    total: formatINR(order.totalPaise),
    track_url: orderUrl(order.id),
    shipment: shipmentText,
    courier: s?.courier ?? "",
    tracking: s?.trackingNumber ?? "",
    phone: settings.contact.phone,
  });
  const n: Notification = {
    id: newId("n"),
    at: new Date().toISOString(),
    channel: "whatsapp",
    kind,
    orderId: order.id,
    customerId: order.customerId,
    to: order.customer.phone,
    message,
    optIn: order.whatsappOptIn,
    status: order.whatsappOptIn ? "queued" : "skipped",
  };
  db.notifications.unshift(n);
  db.notifications = db.notifications.slice(0, 2000);
  return n;
}

export async function listNotifications(): Promise<Notification[]> {
  return (await readDb()).notifications;
}

export async function setNotificationStatus(id: string, status: Notification["status"]): Promise<void> {
  await mutate((db) => {
    const n = db.notifications.find((x) => x.id === id);
    if (!n) return;
    n.status = status;
    n.sentAt = status === "sent" ? new Date().toISOString() : undefined;
  });
}
