import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { requirePermission, currentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { filterOrders, listOrders } from "@/lib/orders";
import { CHANNEL_LABEL, dueOf } from "@/lib/order-calc";
import { formatDate, formatINR } from "@/lib/format";
import { statusStyle } from "@/components/admin/status";
import { CHANNELS, ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/types";

export const metadata = { title: "Orders" };

type SP = Promise<{ status?: string; payment?: string; channel?: string; q?: string; from?: string; to?: string; page?: string; deleted?: string }>;

const PAGE = 25;

export default async function AdminOrders({ searchParams }: { searchParams: SP }) {
  await requirePermission("sales");
  const user = await currentUser();
  const sp = await searchParams;
  const { status = "", payment = "", channel = "", q = "", from = "", to = "" } = sp;
  const all = await listOrders();
  const orders = filterOrders(all, { status, payment, channel, q, from, to });
  const page = Math.max(1, Number(sp.page) || 1);
  const pages = Math.max(1, Math.ceil(orders.length / PAGE));
  const shown = orders.slice((page - 1) * PAGE, page * PAGE);
  const count = (s: string) => all.filter((o) => o.status === s).length;

  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ status, payment, channel, q, from, to, ...extra })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `?${s}` : "";
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="t-h2">Orders</h1>
        <div className="flex gap-2">
          {user && can(user.role, "accounts") && <a href={`/admin/export/orders${qs({ page: "" })}`} className="btn btn-outline btn-sm"><Download aria-hidden size={16} /> Export CSV</a>}
          <Link href="/admin/sales/new" className="btn btn-primary btn-sm"><Plus aria-hidden size={16} /> New sale</Link>
        </div>
      </div>

      {sp.deleted && <p role="status" className="mt-4 rounded-xl border-2 border-garden bg-leaf-tint p-4 font-semibold">Order deleted.</p>}
      <nav aria-label="Filter by status" className="mt-6 flex flex-wrap gap-2">
        {[{ v: "", l: `All (${all.length})` }, ...ORDER_STATUSES.map((s) => ({ v: s, l: `${s[0].toUpperCase()}${s.slice(1)} (${count(s)})` }))].map((f) => (
          <Link key={f.v} href={`/admin/orders${qs({ status: f.v, page: "" })}`} aria-current={status === f.v ? "page" : undefined} className={`rounded-full border-2 px-3.5 py-1.5 text-sm font-bold no-underline ${status === f.v ? "border-garden bg-garden text-white" : "border-line bg-paper hover:border-garden"}`}>
            {f.l}
          </Link>
        ))}
      </nav>

      <form className="mt-5 grid gap-3 rounded-2xl bg-paper p-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_auto] lg:items-end" role="search">
        {status && <input type="hidden" name="status" value={status} />}
        <div>
          <label htmlFor="oq" className="label">Search</label>
          <input id="oq" name="q" defaultValue={q} placeholder="Order or invoice no., name, phone, city" className="field" />
        </div>
        <div>
          <label htmlFor="op" className="label">Payment</label>
          <select id="op" name="payment" defaultValue={payment} className="field">
            <option value="">Any</option>
            {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="oc" className="label">Sold by</label>
          <select id="oc" name="channel" defaultValue={channel} className="field">
            <option value="">Any</option>
            {CHANNELS.map((c) => <option key={c} value={c}>{CHANNEL_LABEL[c]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="of" className="label">From</label>
          <input id="of" name="from" type="date" defaultValue={from} className="field" />
        </div>
        <div>
          <label htmlFor="ot" className="label">To</label>
          <input id="ot" name="to" type="date" defaultValue={to} className="field" />
        </div>
        <div className="flex gap-2">
          <button className="btn btn-dark">Filter</button>
          {(q || payment || channel || from || to) && <Link href={`/admin/orders${qs({ q: "", payment: "", channel: "", from: "", to: "", page: "" })}`} className="btn btn-outline">Clear</Link>}
        </div>
      </form>

      {orders.length === 0 ? (
        <p className="mt-10 text-muted">{all.length === 0 ? "No orders yet. Orders placed on the website will appear here." : "No orders match these filters."}</p>
      ) : (
        <>
          <p className="mt-6 text-sm text-muted" aria-live="polite">{orders.length} {orders.length === 1 ? "order" : "orders"}</p>
          <div className="mt-2 overflow-x-auto rounded-2xl bg-paper">
            <table className="w-full min-w-[56rem] text-left">
              <thead>
                <tr className="border-b border-line text-sm text-muted">
                  <th className="p-3 font-semibold">Order</th>
                  <th className="p-3 font-semibold">Placed</th>
                  <th className="p-3 font-semibold">Customer</th>
                  <th className="p-3 text-right font-semibold">Items</th>
                  <th className="p-3 text-right font-semibold">Total</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 font-semibold">Payment</th>
                  <th className="p-3 text-right font-semibold">Owes</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((o) => (
                  <tr key={o.id} className="border-b border-line last:border-0">
                    <td className="p-3 font-bold"><Link href={`/admin/orders/${o.id}`} className="underline underline-offset-4">{o.id}</Link><span className="block text-xs font-normal text-muted">{CHANNEL_LABEL[o.channel ?? "website"]}{o.invoice ? ` · ${o.invoice.number}` : ""}</span></td>
                    <td className="p-3 text-sm">{formatDate(o.createdAt)}</td>
                    <td className="p-3">
                      {o.customerId ? <Link href={`/admin/customers/${o.customerId}`} className="no-underline hover:underline">{o.customer.name}</Link> : o.customer.name}
                      <span className="block text-sm text-muted">{o.address.city} · {o.customer.phone}</span>
                    </td>
                    <td className="p-3 text-right tabular-nums">{o.items.reduce((n, i) => n + i.qty, 0)}</td>
                    <td className="p-3 text-right font-semibold tabular-nums">{formatINR(o.totalPaise)}</td>
                    <td className="p-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusStyle[o.status]}`}>{o.status}</span></td>
                    <td className="p-3 text-sm">{o.paymentStatus}</td>
                    <td className="p-3 text-right tabular-nums">{dueOf(o) > 0 ? formatINR(dueOf(o)) : <span className="text-muted">–</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pages > 1 && (
            <nav aria-label="Pages" className="mt-4 flex items-center gap-3">
              {page > 1 && <Link href={`/admin/orders${qs({ page: String(page - 1) })}`} className="btn btn-outline btn-sm">Previous</Link>}
              <span className="text-sm text-muted">Page {page} of {pages}</span>
              {page < pages && <Link href={`/admin/orders${qs({ page: String(page + 1) })}`} className="btn btn-outline btn-sm">Next</Link>}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
