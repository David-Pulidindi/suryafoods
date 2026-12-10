import { requirePermission } from "@/lib/auth";
import Link from "next/link";
import { Download } from "lucide-react";
import { buildReport, listOrders } from "@/lib/orders";
import { formatINR, formatShortDate } from "@/lib/format";
import { ORDER_STATUSES } from "@/lib/types";
import { statusStyle } from "@/components/admin/status";

export const metadata = { title: "Reports" };

type SP = Promise<{ days?: string }>;

const RANGES = [7, 30, 90];

/** One-series bar chart (daily order value). Single colour, title carries identity; a table view sits underneath. */
function DailyChart({ data }: { data: { date: string; orders: number; valuePaise: number }[] }) {
  const W = 720;
  const H = 220;
  const pad = { l: 56, r: 8, t: 12, b: 28 };
  const max = Math.max(...data.map((d) => d.valuePaise), 1);
  const nice = (() => {
    const mag = 10 ** Math.floor(Math.log10(max));
    return ([1, 2, 5, 10].map((m) => m * mag).find((v) => v >= max) ?? max);
  })();
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const bw = iw / data.length;
  const ticks = [0, 0.5, 1].map((f) => f * nice);
  const y = (v: number) => pad.t + ih - (v / nice) * ih;
  const every = Math.ceil(data.length / 8);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Daily order value, last days" className="h-auto w-full">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={1} />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--color-muted)">{t === 0 ? "0" : formatINR(Math.round(t))}</text>
        </g>
      ))}
      {data.map((d, i) => {
        const h = (d.valuePaise / nice) * ih;
        const x = pad.l + i * bw + Math.min(bw * 0.18, 4);
        const w = Math.max(bw - Math.min(bw * 0.36, 8), 2);
        return (
          <g key={d.date}>
            <rect x={pad.l + i * bw} y={pad.t} width={bw} height={ih} fill="transparent">
              <title>{`${formatShortDate(d.date + "T12:00:00+05:30")}: ${d.orders} ${d.orders === 1 ? "order" : "orders"}, ${formatINR(d.valuePaise)}`}</title>
            </rect>
            {h > 0 && <rect x={x} y={pad.t + ih - h} width={w} height={h} rx={Math.min(4, w / 2)} fill="var(--color-garden)" pointerEvents="none" />}
            {i % every === 0 && <text x={x + w / 2} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--color-muted)">{formatShortDate(d.date + "T12:00:00+05:30")}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: SP }) {
  await requirePermission("accounts");
  const { days: d } = await searchParams;
  const days = RANGES.includes(Number(d)) ? Number(d) : 30;
  const orders = await listOrders();
  const r = buildReport(orders, days);
  const inRange = r.daily.reduce((a, x) => ({ orders: a.orders + x.orders, value: a.value + x.valuePaise }), { orders: 0, value: 0 });

  const stats = [
    { k: "Order value (not cancelled)", v: formatINR(r.bookedPaise), hint: "all time" },
    { k: "Marked as paid", v: formatINR(r.paidPaise), hint: "all time" },
    { k: "Waiting for payment", v: formatINR(r.duePaise), hint: "all time" },
    { k: "Average order", v: r.averageOrderPaise ? formatINR(r.averageOrderPaise) : "–", hint: "all time" },
  ];

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="t-h2">Sales trends</h1>
        <a href="/admin/export/orders" className="btn btn-outline btn-sm"><Download aria-hidden size={16} /> Export all orders (CSV)</a>
      </div>
      <p className="mt-2 text-muted">Worked out from your real orders only. Nothing here is estimated.</p>

      <dl className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.k} className="bg-paper p-5"><dt className="text-sm font-semibold text-muted">{s.k}</dt><dd className="mt-1 font-display text-2xl tabular-nums">{s.v}</dd><p className="text-xs text-muted">{s.hint}</p></div>
        ))}
      </dl>

      <section aria-labelledby="daily-h" className="mt-8 rounded-2xl bg-paper p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="daily-h" className="t-h3">Order value per day</h2>
            <p className="text-sm text-muted">{inRange.orders} {inRange.orders === 1 ? "order" : "orders"} · {formatINR(inRange.value)} in the last {days} days</p>
          </div>
          <nav aria-label="Time range" className="flex gap-2">
            {RANGES.map((n) => (
              <Link key={n} href={`/admin/reports?days=${n}`} aria-current={days === n ? "page" : undefined} className={`rounded-full border-2 px-3.5 py-1 text-sm font-bold no-underline ${days === n ? "border-garden bg-garden text-white" : "border-line hover:border-garden"}`}>{n} days</Link>
            ))}
          </nav>
        </div>
        <div className="mt-4">
          {inRange.orders === 0 ? <p className="py-8 text-center text-muted">No orders in this period yet.</p> : <DailyChart data={r.daily} />}
        </div>
        {inRange.orders > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-semibold text-garden">Show as a table</summary>
            <table className="mt-3 w-full text-left text-sm">
              <thead><tr className="border-b border-line text-muted"><th className="py-2 font-semibold">Day</th><th className="py-2 text-right font-semibold">Orders</th><th className="py-2 text-right font-semibold">Value</th></tr></thead>
              <tbody>
                {r.daily.filter((x) => x.orders > 0).reverse().map((x) => (
                  <tr key={x.date} className="border-b border-line"><td className="py-2">{formatShortDate(x.date + "T12:00:00+05:30")}</td><td className="py-2 text-right tabular-nums">{x.orders}</td><td className="py-2 text-right tabular-nums">{formatINR(x.valuePaise)}</td></tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="tp-h" className="rounded-2xl bg-paper p-5 md:p-6">
          <h2 id="tp-h" className="t-h3">Top teas</h2>
          {r.topProducts.length === 0 ? <p className="mt-3 text-muted">No sales yet.</p> : (
            <table className="mt-3 w-full text-left">
              <thead><tr className="border-b border-line text-sm text-muted"><th className="py-2 font-semibold">Tea</th><th className="py-2 text-right font-semibold">Units</th><th className="py-2 text-right font-semibold">Value</th></tr></thead>
              <tbody>{r.topProducts.map((t) => <tr key={t.name} className="border-b border-line"><td className="py-2.5">{t.name}</td><td className="py-2.5 text-right tabular-nums">{t.units}</td><td className="py-2.5 text-right tabular-nums">{formatINR(t.revenuePaise)}</td></tr>)}</tbody>
            </table>
          )}
        </section>
        <section aria-labelledby="tc-h" className="rounded-2xl bg-paper p-5 md:p-6">
          <h2 id="tc-h" className="t-h3">Top customers</h2>
          {r.topCustomers.length === 0 ? <p className="mt-3 text-muted">No customers yet.</p> : (
            <table className="mt-3 w-full text-left">
              <thead><tr className="border-b border-line text-sm text-muted"><th className="py-2 font-semibold">Customer</th><th className="py-2 text-right font-semibold">Orders</th><th className="py-2 text-right font-semibold">Spent</th></tr></thead>
              <tbody>{r.topCustomers.map((c) => <tr key={c.customerId} className="border-b border-line"><td className="py-2.5"><Link href={`/admin/customers/${c.customerId}`} className="no-underline hover:underline">{c.name}</Link></td><td className="py-2.5 text-right tabular-nums">{c.orders}</td><td className="py-2.5 text-right tabular-nums">{formatINR(c.spentPaise)}</td></tr>)}</tbody>
            </table>
          )}
        </section>
      </div>

      <section aria-labelledby="st-h" className="mt-6 rounded-2xl bg-paper p-5 md:p-6">
        <h2 id="st-h" className="t-h3">Orders by status</h2>
        <ul className="mt-3 flex flex-wrap gap-3">
          {ORDER_STATUSES.map((s) => (
            <li key={s}><Link href={`/admin/orders?status=${s}`} className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-bold no-underline ${statusStyle[s]}`}>{s}<span className="tabular-nums">{r.byStatus[s]}</span></Link></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
