import { Download } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { listExpenses } from "@/lib/expenses";
import { monthRange } from "@/lib/accounts";
import { istDate } from "@/lib/order-calc";
import { formatDay, formatINR } from "@/lib/format";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/lib/types";
import { ActionForm, Card } from "@/components/admin/ActionForm";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { addExpenseAction, deleteExpenseAction } from "../../sales-actions";

export const metadata = { title: "Expenses" };
export const dynamic = "force-dynamic";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await requirePermission("accounts");
  const { month } = await searchParams;
  const today = istDate(new Date().toISOString());
  const ym = /^\d{4}-\d{2}$/.test(month ?? "") ? (month as string) : today.slice(0, 7);
  const range = monthRange(ym);
  const all = await listExpenses();
  const list = all.filter((e) => e.date >= range.from && e.date <= range.to);
  const total = list.reduce((n, e) => n + e.amountPaise, 0);

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="t-h2">Expenses</h1>
        <p className="mt-2 max-w-prose text-muted">Write down what the business spends, so your profit is real. Tea you buy for stock can go under “Tea purchase”. It is tracked, but profit uses the cost price of what you sell, so it isn’t counted twice.</p>
      </div>

      <Card title="Add an expense" id="exp-add">
        <ActionForm action={addExpenseAction} submitLabel="Add expense" sticky={false}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div><label htmlFor="date" className="label">Date</label><input id="date" name="date" type="date" defaultValue={today} max={today} required className="field" /></div>
            <div><label htmlFor="category" className="label">Category</label><select id="category" name="category" className="field">{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
            <div><label htmlFor="amount" className="label">Amount (₹)</label><input id="amount" name="amount" inputMode="decimal" required className="field" /></div>
            <div className="lg:col-span-2"><label htmlFor="description" className="label">What was it for?</label><input id="description" name="description" maxLength={160} required className="field" /></div>
            <div><label htmlFor="method" className="label">Paid by</label><select id="method" name="method" className="field">{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
            <div className="lg:col-span-3"><label htmlFor="vendor" className="label">Paid to <span className="hint font-normal">(optional)</span></label><input id="vendor" name="vendor" maxLength={80} className="field" /></div>
          </div>
        </ActionForm>
      </Card>

      <section aria-labelledby="list-h" className="rounded-2xl bg-paper p-5 md:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="list-h" className="t-h3">{new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}: {formatINR(total)}</h2>
          <form method="get" className="flex items-end gap-2">
            <div><label htmlFor="month" className="label">Month</label><input id="month" name="month" type="month" defaultValue={ym} className="field" /></div>
            <button className="btn btn-outline btn-sm">Show</button>
            <a className="btn btn-outline btn-sm" href={`/admin/export/expenses?from=${range.from}&to=${range.to}`}><Download aria-hidden size={16} /> CSV</a>
          </form>
        </div>
        {list.length === 0 ? <p className="mt-4 text-muted">No expenses this month.</p> : (
          <ul className="mt-4 divide-y divide-line">
            {list.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-semibold">{e.category}{e.description ? `: ${e.description}` : ""}</p>
                  <p className="text-sm text-muted">{formatDay(e.date)} · {e.method}{e.vendor ? ` · ${e.vendor}` : ""}{e.by ? ` · ${e.by}` : ""}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold tabular-nums">{formatINR(e.amountPaise)}</span>
                  <ConfirmDelete action={deleteExpenseAction} id={e.id} phrase="DELETE" title="Delete this expense?" buttonLabel="Delete" confirmLabel="Delete expense" small>
                    <p>{e.category}, {formatINR(e.amountPaise)}. This can’t be undone.</p>
                  </ConfirmDelete>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
