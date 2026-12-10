import Link from "next/link";
import { AlertTriangle, ArrowRight, ArrowUpRight, Check, Circle, ClipboardList, IndianRupee, MessageCircle, Package, PiggyBank, Plus, ShoppingBag, TrendingUp, UserPlus, Wallet } from "lucide-react";
import { getAllProducts } from "@/lib/products";
import { buildReport, listOrders } from "@/lib/orders";
import { listEnquiries } from "@/lib/enquiries";
import { listNotifications } from "@/lib/notifications";
import { listCustomers } from "@/lib/customers";
import { getSettings } from "@/lib/settings";
import { hasPlaceholders } from "@/lib/settings-core";
import { formatDate, formatINR } from "@/lib/format";
import { minPrice } from "@/lib/catalog";
import { statusStyle } from "@/components/admin/status";
import { requireAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { buildAccounts, buildDues, monthRange } from "@/lib/accounts";
import { istDate } from "@/lib/order-calc";
import { isValidGstin } from "@/lib/gst-states";
import { totpEnabled } from "@/lib/users";
import { readDbShared } from "@/lib/db";

export const metadata = { title: "Overview" };

const DENIED: Record<string, string> = { sales: "taking sales", catalog: "products and stock", accounts: "money reports", content: "website content", settings: "settings", team: "the team", delete: "deleting" };

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const user = await requireAdmin();
  const { denied } = await searchParams;
  const [products, orders, enquiries, notes, customers, s] = await Promise.all([getAllProducts(), listOrders(), listEnquiries(), listNotifications(), listCustomers(), getSettings()]);
  const report = buildReport(orders);
  const db = await readDbShared();
  const today = istDate(new Date().toISOString());
  const todayAcc = buildAccounts(orders, db.expenses, { from: today, to: today });
  const monthAcc = buildAccounts(orders, db.expenses, monthRange(today.slice(0, 7)));
  const dues = buildDues(orders);
  const money = can(user.role, "accounts");
  const twoStep = await totpEnabled(user.id);
  const unpriced = products.filter((p) => p.published && minPrice(p) === null);
  const lowStock = products.flatMap((p) => p.variants.filter((v) => v.stock !== null && v.stock <= s.billing.lowStock).map((v) => ({ p, v })));
  const openEnquiries = enquiries.filter((e) => !e.handled).length;
  const queued = notes.filter((n) => n.status === "queued").length;
  const catalog = can(user.role, "catalog");

  const stats = [
    { label: "Sales today", value: formatINR(todayAcc.salesPaise), sub: `${todayAcc.invoices} ${todayAcc.invoices === 1 ? "invoice" : "invoices"}`, href: "/admin/orders", icon: IndianRupee, tone: "bg-leaf-tint text-garden" },
    { label: "Sales this month", value: formatINR(monthAcc.salesPaise), sub: `${monthAcc.invoices} ${monthAcc.invoices === 1 ? "invoice" : "invoices"}`, href: money ? "/admin/accounts" : "/admin/orders", icon: TrendingUp, tone: "bg-sun-soft text-[#9a6a00]" },
    { label: "Customers owe you", value: formatINR(dues.totalPaise), sub: `${dues.rows.length} ${dues.rows.length === 1 ? "customer" : "customers"}`, href: money ? "/admin/accounts#dues" : "/admin/customers", icon: Wallet, tone: "bg-chai-tint text-chai-deep" },
    ...(money ? [{ label: "Profit this month", value: formatINR(monthAcc.profitPaise), sub: monthAcc.itemsWithoutCost > 0 ? "some items have no cost price" : "after costs and expenses", href: "/admin/accounts", icon: PiggyBank, tone: "bg-[#e4eef6] text-[#1d4f7a]" }] : []),
  ];
  const attention = [
    { label: "New website orders", value: report.byStatus.new, sub: "waiting to be confirmed", href: "/admin/orders?status=new", icon: ShoppingBag },
    { label: "Messages to send", value: queued, sub: "WhatsApp / SMS in the queue", href: "/admin/messages", icon: MessageCircle },
    { label: "Open enquiries", value: openEnquiries, sub: "bulk and business questions", href: "/admin/enquiries", icon: ClipboardList },
  ];

  const policiesFinal = s.policies.approved && ![s.policies.privacy, s.policies.terms, s.policies.shipping].some(hasPlaceholders);
  const checklist = [
    { done: unpriced.length === 0 && products.some((p) => minPrice(p) !== null), label: "Every product on the website has a price", href: "/admin/inventory" },
    { done: s.delivery.flatChargePaise !== null, label: "Delivery charge decided (or confirm by phone for each order)", href: "/admin/settings" },
    { done: policiesFinal, label: "Policies checked and approved", href: "/admin/policies" },
    { done: Boolean(s.business.gstin) && Boolean(s.business.fssai), label: "GSTIN and FSSAI numbers added", href: "/admin/settings" },
    { done: s.billing.gstEnabled && isValidGstin(s.business.gstin), label: "GST switched on for invoices (Billing & GST), if you are registered", href: "/admin/billing" },
    { done: twoStep, label: "Two-step sign-in turned on for your login (Security)", href: "/admin/security" },
    { done: Boolean(s.contact.whatsapp), label: "WhatsApp number added", href: "/admin/settings" },
    { done: products.every((p) => p.ingredientsVerified), label: "Ingredients checked against the printed packs", href: "/admin/products" },
  ];
  const left = checklist.filter((c) => !c.done).length;
  const doneCount = checklist.length - left;

  // Last 14 days of order value, for the chart.
  const days = report.daily.slice(-14);
  const maxDay = Math.max(...days.map((d) => d.valuePaise), 0);
  const fortnightPaise = days.reduce((a, d) => a + d.valuePaise, 0);
  const fortnightOrders = days.reduce((a, d) => a + d.orders, 0);
  const dayLabel = (date: string) => new Date(date + "T00:00:00+05:30").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

  const statusRows = (["new", "confirmed", "packed", "shipped", "delivered", "cancelled"] as const).map((k) => ({ k, n: report.byStatus[k] }));
  const statusMax = Math.max(1, ...statusRows.map((r) => r.n));

  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const todayLong = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

  const quick = [
    { href: "/admin/sales/new", label: "New sale", icon: Plus },
    { href: "/admin/customers/new", label: "Add customer", icon: UserPlus },
    ...(catalog ? [{ href: "/admin/inventory", label: "Update stock", icon: Package }] : []),
    { href: "/admin/orders", label: "All orders", icon: ClipboardList },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted">{todayLong}</p>
          <h1 className="t-h2 mt-1">{greeting}, {user.name.split(" ")[0]}</h1>
          <p className="mt-1 text-muted">Here’s how the business is doing today.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {quick.slice(1).map((q) => (
            <Link key={q.href} href={q.href} className="btn btn-sm border-line bg-paper text-ink shadow-sm hover:border-garden">
              <q.icon aria-hidden size={16} /> {q.label}
            </Link>
          ))}
        </div>
      </div>

      {denied && (
        <p role="alert" className="flex items-start gap-3 rounded-xl border border-chai/40 bg-chai-tint p-4 font-semibold text-chai-deep">
          <AlertTriangle aria-hidden size={20} className="mt-0.5 shrink-0" />
          Your login doesn’t include {DENIED[denied] ?? "that"}. Ask the owner if you need it.
        </p>
      )}

      <dl className={`grid grid-cols-2 gap-3 sm:gap-4 ${stats.length === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
        {stats.map((st) => (
          <Link key={st.label} href={st.href} className="card group block p-4 no-underline transition-shadow hover:shadow-md sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <dt className="text-[0.82rem] font-semibold text-muted sm:text-sm">{st.label}</dt>
              <span aria-hidden className={`hidden size-9 shrink-0 place-items-center rounded-xl sm:grid ${st.tone}`}>
                <st.icon size={18} />
              </span>
            </div>
            <dd className="mt-2 font-display text-[1.45rem] font-semibold leading-none sm:text-[1.9rem] tabular-nums">{st.value}</dd>
            <dd className="mt-2 flex items-center gap-1 text-xs text-muted sm:text-sm">
              {st.sub}
              <ArrowUpRight aria-hidden size={14} className="ml-auto opacity-0 transition-opacity group-hover:opacity-100" />
            </dd>
          </Link>
        ))}
      </dl>

      <div className="grid gap-4 sm:grid-cols-3">
        {attention.map((a) => (
          <Link key={a.label} href={a.href} className={`card flex items-center gap-4 p-4 no-underline transition-shadow hover:shadow-md ${a.value > 0 ? "ring-2 ring-sun/70" : ""}`}>
            <span aria-hidden className={`grid size-11 shrink-0 place-items-center rounded-xl ${a.value > 0 ? "bg-sun text-garden-deep" : "bg-mist text-muted"}`}>
              <a.icon size={20} />
            </span>
            <span className="min-w-0">
              <span className="flex items-baseline gap-2">
                <span className="font-display text-2xl font-semibold tabular-nums">{a.value}</span>
                <span className="truncate font-semibold">{a.label}</span>
              </span>
              <span className="block truncate text-sm text-muted">{a.sub}</span>
            </span>
          </Link>
        ))}
      </div>

      {left > 0 && (
        <section aria-labelledby="launch" className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-sun-soft/60 px-5 py-4">
            <div>
              <h2 id="launch" className="t-h3">Finish setting up the shop</h2>
              <p className="text-sm text-muted">{left} {left === 1 ? "thing" : "things"} left before you go live</p>
            </div>
            <div className="flex min-w-48 items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={checklist.length} aria-valuenow={doneCount}>
                <div className="h-full rounded-full bg-garden" style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
              </div>
              <span className="text-sm font-bold tabular-nums">{doneCount}/{checklist.length}</span>
            </div>
          </div>
          <ul className="grid gap-x-6 p-3 md:grid-cols-2">
            {checklist.map((c) => (
              <li key={c.label}>
                {c.done ? (
                  <span className="flex items-start gap-3 rounded-lg px-2 py-2 text-muted line-through">
                    <Check aria-hidden size={18} className="mt-0.5 shrink-0 text-garden" />
                    {c.label}
                  </span>
                ) : (
                  <Link href={c.href} className="group flex items-start gap-3 rounded-lg px-2 py-2 font-medium no-underline hover:bg-mist">
                    <Circle aria-hidden size={18} className="mt-0.5 shrink-0 text-muted" />
                    <span className="flex-1">{c.label}</span>
                    <ArrowRight aria-hidden size={16} className="mt-1 shrink-0 text-garden opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <section aria-labelledby="trend" className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="trend" className="t-h3">Orders, last 14 days</h2>
              <p className="text-sm text-muted">{fortnightOrders} {fortnightOrders === 1 ? "order" : "orders"} · {formatINR(fortnightPaise)}</p>
            </div>
            {money && <Link href="/admin/reports" className="inline-flex items-center gap-1 text-sm font-semibold text-garden">Sales trends <ArrowRight aria-hidden size={14} /></Link>}
          </div>
          <div className="relative mt-6">
            <ol className="flex h-32 sm:h-44 items-end gap-1.5 border-b border-line sm:gap-2" aria-label="Order value per day">
              {days.map((d) => (
                <li key={d.date} className="group relative flex h-full flex-1 items-end" title={`${dayLabel(d.date)}: ${formatINR(d.valuePaise)}, ${d.orders} ${d.orders === 1 ? "order" : "orders"}`}>
                  <span className="sr-only">{dayLabel(d.date)}: {formatINR(d.valuePaise)}, {d.orders} orders</span>
                  <span
                    aria-hidden
                    className={`w-full rounded-t-md transition-colors ${d.valuePaise > 0 ? "bg-garden group-hover:bg-leaf" : "bg-line/70"}`}
                    style={{ height: maxDay > 0 && d.valuePaise > 0 ? `${Math.max(6, (d.valuePaise / maxDay) * 100)}%` : "4px" }}
                  />
                </li>
              ))}
            </ol>
            {maxDay === 0 && <p className="absolute inset-x-0 top-10 text-center sm:top-14 text-sm text-muted">No orders in the last two weeks yet.</p>}
            <div aria-hidden className="mt-2 flex justify-between text-xs text-muted">
              <span>{days[0] && dayLabel(days[0].date)}</span>
              <span>{days[6] && dayLabel(days[6].date)}</span>
              <span>Today</span>
            </div>
          </div>
        </section>

        <section aria-labelledby="pipeline" className="card p-5">
          <div className="flex items-center justify-between">
            <h2 id="pipeline" className="t-h3">Order pipeline</h2>
            <span className="text-sm text-muted">{report.totalOrders} total</span>
          </div>
          <ul className="mt-5 space-y-3.5">
            {statusRows.map((r) => (
              <li key={r.k}>
                <Link href={`/admin/orders?status=${r.k}`} className="group block no-underline">
                  <span className="flex items-center justify-between text-sm">
                    <span className="font-medium capitalize group-hover:underline">{r.k}</span>
                    <span className="font-semibold tabular-nums">{r.n}</span>
                  </span>
                  <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-mist">
                    <span className={`block h-full rounded-full ${statusStyle[r.k].split(" ")[0]}`} style={{ width: `${(r.n / statusMax) * 100}%` }} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <section aria-labelledby="recent" className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4">
            <h2 id="recent" className="t-h3">Latest orders</h2>
            <Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-garden">All orders <ArrowRight aria-hidden size={14} /></Link>
          </div>
          {orders.length === 0 ? (
            <div className="grid place-items-center gap-3 border-t border-line px-5 py-12 text-center">
              <span aria-hidden className="grid size-12 place-items-center rounded-2xl bg-mist text-muted"><ShoppingBag size={22} /></span>
              <p className="max-w-sm text-muted">No orders yet. Website orders and sales you enter appear here straight away.</p>
              <Link href="/admin/sales/new" className="btn btn-dark btn-sm"><Plus aria-hidden size={16} /> Enter a sale</Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="text-left">
                <thead>
                  <tr>
                    <th className="px-5 py-2.5">Order</th>
                    <th className="px-5 py-2.5">Customer</th>
                    <th className="px-5 py-2.5">Date</th>
                    <th className="px-5 py-2.5 text-right">Total</th>
                    <th className="px-5 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line border-t border-line">
                  {orders.slice(0, 6).map((o) => (
                    <tr key={o.id}>
                      <td className="px-5 py-3"><Link href={`/admin/orders/${o.id}`} className="font-bold underline-offset-4 hover:underline">{o.id}</Link></td>
                      <td className="px-5 py-3">{o.customer.name}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-sm text-muted">{formatDate(o.createdAt)}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatINR(o.totalPaise)}</td>
                      <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${statusStyle[o.status]}`}>{o.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="space-y-4">
          <section aria-labelledby="stock" className="card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4">
              <h2 id="stock" className="t-h3">Low stock</h2>
              {catalog && <Link href="/admin/inventory" className="text-sm font-semibold text-garden">Update</Link>}
            </div>
            {lowStock.length === 0 ? (
              <p className="border-t border-line px-5 py-4 text-sm text-muted">Nothing is running low. Stock is only counted for packs where you enter a number.</p>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {lowStock.map(({ p, v }) => (
                  <li key={p.id + v.id} className="flex items-center justify-between gap-4 px-5 py-3">
                    {catalog ? <Link href={`/admin/products/${p.id}`} className="font-medium no-underline hover:underline">{p.name}{v.label ? ` – ${v.label}` : ""}</Link> : <span className="font-medium">{p.name}{v.label ? ` – ${v.label}` : ""}</span>}
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${v.stock === 0 ? "bg-chai-tint text-chai-deep" : "bg-sun-soft text-ink"}`}>{v.stock === 0 ? "Out of stock" : `${v.stock} left`}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {unpriced.length > 0 && (
            <section aria-labelledby="unpriced" className="card overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4">
                <h2 id="unpriced" className="t-h3">{unpriced.length} without a price</h2>
                {catalog && <Link href="/admin/inventory" className="text-sm font-semibold text-garden">Set prices</Link>}
              </div>
              <ul className="divide-y divide-line border-t border-line">
                {unpriced.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    {catalog ? <Link href={`/admin/products/${p.id}`} className="font-medium no-underline hover:underline">{p.name}</Link> : <span className="font-medium">{p.name}</span>}
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-chai-tint px-2.5 py-0.5 text-xs font-bold text-chai-deep">Can’t be ordered</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
