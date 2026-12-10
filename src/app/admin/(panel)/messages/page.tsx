import { requirePermission } from "@/lib/auth";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { listNotifications } from "@/lib/notifications";
import { formatDate } from "@/lib/format";
import { waLink } from "@/lib/phone";
import { setMessageStatusAction } from "../../actions";

export const metadata = { title: "Messages" };

type SP = Promise<{ show?: string }>;

export default async function MessagesPage({ searchParams }: { searchParams: SP }) {
  await requirePermission("sales");
  const { show = "queued" } = await searchParams;
  const all = await listNotifications();
  const count = (s: string) => all.filter((n) => n.status === s).length;
  const list = all.filter((n) => n.status === show).slice(0, 100);
  const tabs = [
    { v: "queued", l: `To send (${count("queued")})` },
    { v: "sent", l: `Sent (${count("sent")})` },
    { v: "skipped", l: `No consent (${count("skipped")})` },
  ];

  return (
    <div className="max-w-4xl">
      <h1 className="t-h2">Messages</h1>
      <p className="mt-2 max-w-prose text-muted">
        Every order event prepares a ready-to-send WhatsApp message in the customer’s name, using the wording in Settings. Open it in WhatsApp, press send, then mark it sent.
      </p>
      <p className="mt-2 max-w-prose rounded-xl bg-leaf-tint p-4 text-sm">
        <strong>Automation later:</strong> this list is the outbox. When WhatsApp Business API access is ready, a small sender can read the “to send” rows, deliver them and mark them sent. Nothing else needs to change.
      </p>

      <nav aria-label="Filter messages" className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link key={t.v} href={`/admin/messages?show=${t.v}`} aria-current={show === t.v ? "page" : undefined} className={`rounded-full border-2 px-3.5 py-1.5 text-sm font-bold no-underline ${show === t.v ? "border-garden bg-garden text-white" : "border-line bg-paper hover:border-garden"}`}>{t.l}</Link>
        ))}
      </nav>

      {list.length === 0 ? (
        <p className="mt-10 text-muted">{show === "queued" ? "Nothing waiting to be sent." : "Nothing here."}</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {list.map((n) => (
            <li key={n.id} className="rounded-2xl bg-paper p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <p className="font-semibold"><Link href={`/admin/orders/${n.orderId}`} className="underline underline-offset-4">{n.orderId}</Link> · {n.kind} · {n.to}</p>
                <p className="text-muted">{formatDate(n.at)}</p>
              </div>
              <p className="mt-3 whitespace-pre-line rounded-lg bg-mist p-3 text-sm">{n.message}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {n.optIn ? (
                  <a href={waLink(n.to, n.message)} target="_blank" rel="noopener noreferrer" className="btn btn-dark btn-sm"><MessageCircle aria-hidden size={16} /> Open WhatsApp</a>
                ) : (
                  <p className="text-sm text-muted">This customer didn’t agree to WhatsApp updates. Call them if the update matters.</p>
                )}
                {n.status === "queued" && (
                  <>
                    <form action={setMessageStatusAction}><input type="hidden" name="id" value={n.id} /><input type="hidden" name="status" value="sent" /><button className="btn btn-outline btn-sm">Mark sent</button></form>
                    <form action={setMessageStatusAction}><input type="hidden" name="id" value={n.id} /><input type="hidden" name="status" value="skipped" /><button className="btn btn-outline btn-sm">Skip</button></form>
                  </>
                )}
                {n.status === "sent" && n.sentAt && <p className="text-sm text-muted">Sent {formatDate(n.sentAt)}</p>}
                {n.status !== "queued" && n.optIn && (
                  <form action={setMessageStatusAction}><input type="hidden" name="id" value={n.id} /><input type="hidden" name="status" value="queued" /><button className="btn btn-outline btn-sm">Put back in “to send”</button></form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
