import Link from "next/link";
import { ArrowRight, Check, Circle } from "lucide-react";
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

  const stats = [
    { label: "Sales today", value: formatINR(todayAcc.salesPaise), sub: `${todayAcc.invoices} ${todayAcc.invoices === 1 ? "invoice" : "invoices"}`, href: "/admin/orders" },
    { label: "Sales this month", value: formatINR(monthAcc.salesPaise), sub: `${monthAcc.invoices} invoices`, href: money ? "/admin/accounts" : "/admin/orders" },
    { label: "Customers owe you", value: formatINR(dues.totalPaise), sub: `${dues.rows.length} ${dues.rows.length === 1 ? "customer" : "customers"}`, href: money ? "/admin/accounts#dues" : "/admin/customers" },
    ...(money ? [{ label: "Profit this month", value: formatINR(monthAcc.profitPaise), sub: monthAcc.itemsWithoutCost > 0 ? "some items have no cost price" : "after costs and expenses", href: "/admin/accounts" }] : []),
    { label: "New website orders", value: String(report.byStatus.new), sub: "to confirm", href: "/admin/orders?status=new" },
    { label: "Messages to send", value: String(queued), sub: `${openEnquiries} open enquiries`, href: "/admin/messages" },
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

  return (
    <div className="max-w-6xl space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="t-h2">Overview</h1>
        <Link href="/admin/sales/new" className="btn btn-primary">New sale</Link>
      </div>
      {denied && <p role="alert" className="rounded-xl border-2 border-chai bg-chai-tint p-4 font-semibold text-chai-deep">Your login doesn’t include {DENIED[denied] ?? "that"}. Ask the owner if you need it.</p>}

      {left > 0 && (
        <section aria-labelledby="launch" className="rounded-2xl border-2 border-sun bg-sun-soft p-5 md:p-6">
          <h2 id="launch" className="t-h3">{left} {left === 1 ? "thing" : "things"} left to set up</h2>
          <ul className="mt-3 grid gap-x-8 gap-y-2 md:grid-cols-2">
            {checklist.map((c) => (
              <li key={c.label} className="flex items-start gap-2.5">
                {c.done ? <Check aria-hidden size={18} className="mt-0.5 shrink-0 text-garden" /> : <Circle aria-hidden size={18} className="mt-0.5 shrink-0 text-muted" />}
                <span className={c.done ? "text-muted line-through" : ""}>
                  {c.href && !c.done ? <Link href={c.href} className="font-semibold text-garden-deep underline underline-offset-4">{c.label}</Link> : c.label}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <dl className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((st) => (
          <div key={st.label} className="bg-paper p-5">
            <dt className="text-sm font-semibold text-muted">{st.label}</dt>
            <dd className="mt-1 font-display text-3xl tabular-nums"><Link href={st.href} className="no-underline hover:underline">{st.value}</Link></dd>
            <dd className="mt-0.5 text-sm text-muted">{st.sub}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="recent">
          <div className="flex items-center justify-between"><h2 id="recent" className="t-h3">Latest orders</h2><Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-garden">All orders <ArrowRight aria-hidden size={14} /></Link></div>
          {orders.length === 0 ? <p className="mt-3 text-muted">No orders yet. They appear here as soon as a customer orders.</p> : (
            <ul className="mt-3 divide-y divide-line rounded-2xl bg-paper">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div><Link href={`/admin/orders/${o.id}`} className="font-bold underline underline-offset-4">{o.id}</Link><p className="text-sm text-muted">{o.customer.name} · {formatDate(o.createdAt)}</p></div>
                  <div className="flex items-center gap-3"><span className="font-semibold tabular-nums">{formatINR(o.totalPaise)}</span><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusStyle[o.status]}`}>{o.status}</span></div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-8">
          <section aria-labelledby="stock">
            <h2 id="stock" className="t-h3">Low stock</h2>
            {lowStock.length === 0 ? <p className="mt-3 text-muted">Nothing is running low. Stock is only counted for packs where you enter a number.</p> : (
              <ul className="mt-3 divide-y divide-line rounded-2xl bg-paper">
                {lowStock.map(({ p, v }) => (
                  <li key={p.id + v.id} className="flex justify-between gap-4 p-4">
                    <Link href={`/admin/products/${p.id}`} className="font-semibold no-underline hover:underline">{p.name}{v.label ? ` – ${v.label}` : ""}</Link>
                    <span className={v.stock === 0 ? "font-bold text-chai-deep" : ""}>{v.stock === 0 ? "Out of stock" : `${v.stock} left`}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {unpriced.length > 0 && (
            <section aria-labelledby="unpriced">
              <h2 id="unpriced" className="t-h3">{unpriced.length} without a price</h2>
              <ul className="mt-3 divide-y divide-line rounded-2xl bg-paper">
                {unpriced.map((p) => <li key={p.id} className="p-4"><Link href={`/admin/products/${p.id}`} className="font-semibold text-garden underline underline-offset-4">{p.name}</Link></li>)}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
