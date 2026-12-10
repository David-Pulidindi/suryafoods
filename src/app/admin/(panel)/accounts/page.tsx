import Link from "next/link";
import { Download } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { readDbShared } from "@/lib/db";
import { buildAccounts, buildDues, fyRange, monthRange, type Period } from "@/lib/accounts";
import { financialYear } from "@/lib/billing";
import { istDate } from "@/lib/order-calc";
import { getSettings } from "@/lib/settings";
import { formatDate, formatDay, formatINR } from "@/lib/format";
import { CHANNEL_LABEL } from "@/lib/order-calc";

export const metadata = { title: "Accounts and GST" };
export const dynamic = "force-dynamic";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const th = "py-2 pr-4 text-left text-xs font-bold uppercase tracking-wider text-muted";
const num = "py-2 pl-4 text-right tabular-nums";

function previousMonth(today: string): string {
  const [y, m] = today.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export default async function AccountsPage({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  await requirePermission("accounts");
  const sp = await searchParams;
  const today = istDate(new Date().toISOString());
  const fy = financialYear(new Date().toISOString());
  const lastFy = `${Number(fy.slice(0, 4)) - 1}-${String(Number(fy.slice(0, 4))).slice(2)}`;
  const range = sp.range ?? "month";
  let period: Period;
  let label: string;
  if (range === "today") { period = { from: today, to: today }; label = "Today"; }
  else if (range === "last-month") { period = monthRange(previousMonth(today)); label = "Last month"; }
  else if (range === "fy") { period = fyRange(fy); label = `Financial year ${fy}`; }
  else if (range === "last-fy") { period = fyRange(lastFy); label = `Financial year ${lastFy}`; }
  else if (range === "custom" && DATE.test(sp.from ?? "") && DATE.test(sp.to ?? "")) { period = { from: sp.from as string, to: sp.to as string }; label = `${formatDate(period.from)} to ${formatDate(period.to)}`; }
  else { period = monthRange(today.slice(0, 7)); label = "This month"; }

  const [db, settings] = await Promise.all([readDbShared(), getSettings()]);
  const a = buildAccounts(db.orders, db.expenses, period);
  const dues = buildDues(db.orders);
  const gst = settings.billing.gstEnabled;
  const qs = `from=${period.from}&to=${period.to}`;
  const card = "rounded-2xl bg-paper p-5 md:p-6";
  const ranges: [string, string][] = [["today", "Today"], ["month", "This month"], ["last-month", "Last month"], ["fy", "This financial year"], ["last-fy", "Last financial year"]];

  return (
    <div className="max-w-6xl space-y-8">
      <div>
        <h1 className="t-h2">Accounts and GST</h1>
        <p className="mt-2 max-w-prose text-muted">Worked out from your invoices, payments and expenses. Sales are counted on the invoice date. Share the downloads with your accountant.</p>
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3 rounded-2xl bg-paper p-4">
        <div>
          <label htmlFor="range" className="label">Period</label>
          <select id="range" name="range" defaultValue={range} className="field w-56">
            {ranges.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            <option value="custom">Choose dates…</option>
          </select>
        </div>
        <div><label htmlFor="from" className="label">From</label><input id="from" name="from" type="date" defaultValue={period.from} className="field" /></div>
        <div><label htmlFor="to" className="label">To</label><input id="to" name="to" type="date" defaultValue={period.to} className="field" /></div>
        <button className="btn btn-dark btn-sm">Show</button>
        <p className="hint w-full">Dates apply when “Choose dates…” is selected. Showing: <strong>{label}</strong> ({formatDay(period.from)} to {formatDay(period.to)}).</p>
      </form>

      <dl className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Sales (with tax)", formatINR(a.salesPaise), `${a.invoices} invoices${a.cancelledInvoices ? `, ${a.cancelledInvoices} cancelled` : ""}`],
          [gst ? "GST collected" : "Taxable sales", formatINR(gst ? a.taxPaise : a.taxablePaise), gst ? "to pay to the government" : "GST is off"],
          ["Money received", formatINR(a.collections.total), "payments in this period"],
          ["Profit", formatINR(a.profitPaise), "see how it is worked out below"],
        ].map(([k, v, sub]) => (
          <div key={k} className="bg-paper p-5"><dt className="text-sm font-semibold text-muted">{k}</dt><dd className="mt-1 font-display text-3xl tabular-nums">{v}</dd><dd className="mt-0.5 text-sm text-muted">{sub}</dd></div>
        ))}
      </dl>
      {a.uninvoicedOrders > 0 && <p className="rounded-xl bg-sun-soft p-3 text-sm font-semibold">{a.uninvoicedOrders} order{a.uninvoicedOrders === 1 ? " has" : "s have"} no invoice yet, so {a.uninvoicedOrders === 1 ? "it isn’t" : "they aren’t"} counted here. <Link href="/admin/orders" className="underline underline-offset-4">Go to orders</Link></p>}

      {gst && (
        <section aria-labelledby="gst-h" className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="gst-h" className="t-h3">GST on sales</h2>
            <div className="flex gap-2"><a className="btn btn-outline btn-sm" href={`/admin/export/sales?${qs}`}><Download aria-hidden size={16} /> Invoice register (CSV)</a><a className="btn btn-outline btn-sm" href={`/admin/export/hsn?${qs}`}><Download aria-hidden size={16} /> HSN summary (CSV)</a></div>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[34rem]">
              <thead><tr className="border-b border-line"><th className={th}>Rate</th><th className={`${th} text-right`}>Taxable value</th><th className={`${th} text-right`}>CGST</th><th className={`${th} text-right`}>SGST</th><th className={`${th} text-right`}>IGST</th></tr></thead>
              <tbody>
                {a.rates.map((r) => <tr key={r.rateBp} className="border-b border-line"><td className="py-2 pr-4">{r.rateBp / 100}%</td><td className={num}>{formatINR(r.taxablePaise)}</td><td className={num}>{formatINR(r.cgstPaise)}</td><td className={num}>{formatINR(r.sgstPaise)}</td><td className={num}>{formatINR(r.igstPaise)}</td></tr>)}
                <tr className="font-bold"><td className="py-2 pr-4">Total</td><td className={num}>{formatINR(a.taxablePaise)}</td><td className={num}>{formatINR(a.cgstPaise)}</td><td className={num}>{formatINR(a.sgstPaise)}</td><td className={num}>{formatINR(a.igstPaise)}</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-muted">To businesses with a GSTIN (B2B): {a.b2b.invoices} invoices, taxable {formatINR(a.b2b.taxablePaise)}, tax {formatINR(a.b2b.taxPaise)}. To everyone else (B2C): {a.b2c.invoices} invoices, taxable {formatINR(a.b2c.taxablePaise)}, tax {formatINR(a.b2c.taxPaise)}.</p>
          {a.hsn.length > 0 && (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[34rem]">
                <caption className="pb-1 text-left text-sm font-semibold">By HSN code</caption>
                <thead><tr className="border-b border-line"><th className={th}>HSN</th><th className={th}>Rate</th><th className={`${th} text-right`}>Qty</th><th className={`${th} text-right`}>Taxable value</th><th className={`${th} text-right`}>Tax</th></tr></thead>
                <tbody>{a.hsn.map((h) => <tr key={`${h.hsn}${h.rateBp}`} className="border-b border-line"><td className="py-2 pr-4">{h.hsn}</td><td className="py-2 pr-4">{h.rateBp / 100}%</td><td className={num}>{h.qty}</td><td className={num}>{formatINR(h.taxablePaise)}</td><td className={num}>{formatINR(h.cgstPaise + h.sgstPaise + h.igstPaise)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
          <p className="hint mt-4">These figures help your accountant file returns. Please check rates and treatment with them: this software doesn’t file returns or e-invoices for you.</p>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="profit-h" className={card}>
          <h2 id="profit-h" className="t-h3">Profit</h2>
          <dl className="mt-3 space-y-1.5">
            <div className="flex justify-between"><dt>Sales before tax</dt><dd className="tabular-nums">{formatINR(a.taxablePaise)}</dd></div>
            <div className="flex justify-between"><dt>Cost of the tea sold</dt><dd className="tabular-nums">− {formatINR(a.cogsPaise)}</dd></div>
            <div className="flex justify-between border-t border-line pt-1.5"><dt>Gross margin</dt><dd className="tabular-nums">{formatINR(a.marginPaise)}</dd></div>
            <div className="flex justify-between"><dt>Running costs (expenses)</dt><dd className="tabular-nums">− {formatINR(a.expenses.operating)}</dd></div>
            <div className="flex justify-between border-t-2 border-ink pt-1.5 text-lg font-bold"><dt>Profit</dt><dd className="tabular-nums">{formatINR(a.profitPaise)}</dd></div>
          </dl>
          <p className="hint mt-3">Tea you buy is counted when it is sold (using the cost price on each pack), so “Tea purchase” expenses ({formatINR((a.expenses.byCategory.find((c) => c.category === "Tea purchase")?.amountPaise) ?? 0)}) aren’t counted twice.{a.itemsWithoutCost > 0 && <> <strong>{a.itemsWithoutCost} units sold had no cost price</strong>, so profit is higher than it really is. Add cost prices in each product.</>}</p>
        </section>

        <section aria-labelledby="coll-h" className={card}>
          <h2 id="coll-h" className="t-h3">Money received, by how it was paid</h2>
          {a.collections.byMethod.length === 0 ? <p className="mt-3 text-muted">No payments in this period.</p> : (
            <ul className="mt-3 divide-y divide-line">{a.collections.byMethod.map((m) => <li key={m.method} className="flex justify-between py-2"><span className="capitalize">{m.method}</span><span className="tabular-nums">{formatINR(m.amountPaise)}</span></li>)}</ul>
          )}
          <h3 className="mt-5 font-bold">Sales by type</h3>
          {a.byChannel.length === 0 ? <p className="mt-2 text-muted">No sales in this period.</p> : (
            <ul className="mt-2 divide-y divide-line">{a.byChannel.map((c) => <li key={c.channel} className="flex justify-between py-2"><span>{CHANNEL_LABEL[c.channel] ?? c.channel} <span className="text-muted">· {c.invoices}</span></span><span className="tabular-nums">{formatINR(c.salesPaise)}</span></li>)}</ul>
          )}
        </section>

        <section aria-labelledby="exp-h" className={card}>
          <div className="flex items-center justify-between gap-3"><h2 id="exp-h" className="t-h3">Expenses</h2><Link href="/admin/expenses" className="text-sm font-semibold text-garden underline underline-offset-4">Add or view</Link></div>
          {a.expenses.byCategory.length === 0 ? <p className="mt-3 text-muted">No expenses in this period.</p> : (
            <ul className="mt-3 divide-y divide-line">{a.expenses.byCategory.map((c) => <li key={c.category} className="flex justify-between py-2"><span>{c.category}</span><span className="tabular-nums">{formatINR(c.amountPaise)}</span></li>)}<li className="flex justify-between py-2 font-bold"><span>Total</span><span className="tabular-nums">{formatINR(a.expenses.total)}</span></li></ul>
          )}
        </section>

        <section id="dues" aria-labelledby="dues-h" className={card}>
          <div className="flex items-center justify-between gap-3"><h2 id="dues-h" className="t-h3">Customers who owe you</h2><a className="btn btn-outline btn-sm" href="/admin/export/dues"><Download aria-hidden size={16} /> CSV</a></div>
          <p className="mt-1 text-sm text-muted">As of today, whatever period is shown. Total {formatINR(dues.totalPaise)}: up to 30 days {formatINR(dues.buckets["0-30"])}, 31 to 60 days {formatINR(dues.buckets["31-60"])}, over 60 days {formatINR(dues.buckets["60+"])}.</p>
          {dues.rows.length === 0 ? <p className="mt-3 text-muted">Nobody owes you anything.</p> : (
            <ul className="mt-3 divide-y divide-line">
              {dues.rows.slice(0, 12).map((d) => (
                <li key={d.customerId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span>{d.customerId !== "walkin" && d.customerId !== "deleted" ? <Link href={`/admin/customers/${d.customerId}`} className="font-semibold underline underline-offset-4">{d.name}</Link> : <strong>{d.name}</strong>}<span className="block text-sm text-muted">{d.orders} unpaid · oldest {d.oldestDays} days</span></span>
                  <span className={`font-bold tabular-nums ${d.bucket === "60+" ? "text-chai-deep" : ""}`}>{formatINR(d.duePaise)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="reg-h" className={card}>
        <h2 id="reg-h" className="t-h3">Invoices in this period</h2>
        {a.rows.length === 0 ? <p className="mt-3 text-muted">No invoices in this period.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[40rem]">
              <thead><tr className="border-b border-line"><th className={th}>Invoice</th><th className={th}>Date</th><th className={th}>Customer</th><th className={`${th} text-right`}>Taxable</th><th className={`${th} text-right`}>Tax</th><th className={`${th} text-right`}>Total</th></tr></thead>
              <tbody>
                {a.rows.slice(-200).reverse().map((r) => (
                  <tr key={r.invoiceNumber} className={`border-b border-line ${r.cancelled ? "text-muted line-through" : ""}`}>
                    <td className="py-2 pr-4"><Link href={`/admin/orders/${r.order.id}`} className="font-semibold underline underline-offset-4">{r.invoiceNumber}</Link>{r.cancelled && <span className="ml-2 text-xs no-underline">(cancelled)</span>}</td>
                    <td className="py-2 pr-4">{formatDate(r.order.invoice!.issuedAt)}</td>
                    <td className="py-2 pr-4">{r.order.customer.company || r.order.customer.name}</td>
                    <td className={num}>{formatINR(r.taxablePaise)}</td>
                    <td className={num}>{formatINR(r.cgstPaise + r.sgstPaise + r.igstPaise)}</td>
                    <td className={num}>{formatINR(r.totalPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {a.rows.length > 200 && <p className="hint mt-2">Showing the latest 200. Download the register for all {a.rows.length}.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
