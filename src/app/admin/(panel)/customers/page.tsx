import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { currentUser, requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { listCustomers } from "@/lib/customers";
import { formatINR, formatShortDate } from "@/lib/format";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { deleteCustomerAction } from "../../actions";

export const metadata = { title: "Customers" };

type SP = Promise<{ q?: string; sort?: string; wa?: string; page?: string; deleted?: string; owes?: string }>;

const PAGE = 25;

export default async function CustomersPage({ searchParams }: { searchParams: SP }) {
  await requirePermission("sales");
  const user = await currentUser();
  const sp = await searchParams;
  const { q = "", sort = "recent", wa = "", owes = "" } = sp;
  const all = await listCustomers();
  const needle = q.trim().toLowerCase();
  let list = all.filter((c) => {
    if (wa === "1" && !c.whatsappOptIn) return false;
    if (owes === "1" && c.duePaise <= 0) return false;
    if (!needle) return true;
    return [c.name, c.phone, c.email ?? "", c.company ?? "", c.gstin ?? "", c.tags.join(" "), c.addresses[0]?.city ?? ""].join(" ").toLowerCase().includes(needle);
  });
  list = [...list].sort((a, b) => {
    if (sort === "owes") return b.duePaise - a.duePaise;
    if (sort === "spent") return b.spentPaise - a.spentPaise;
    if (sort === "orders") return b.orderCount - a.orderCount;
    if (sort === "name") return a.name.localeCompare(b.name);
    return (b.lastOrderAt ?? b.createdAt).localeCompare(a.lastOrderAt ?? a.createdAt);
  });

  const page = Math.max(1, Number(sp.page) || 1);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const shown = list.slice((page - 1) * PAGE, page * PAGE);
  const qs = (n: number) => `?${new URLSearchParams({ ...(q && { q }), ...(sort !== "recent" && { sort }), ...(wa && { wa }), ...(owes && { owes }), page: String(n) })}`;

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="t-h2">Customers</h1>
        <div className="flex gap-2">
          <Link href="/admin/customers/new" className="btn btn-primary btn-sm"><Plus aria-hidden size={16} /> Add customer</Link>
          {user && can(user.role, "accounts") && <a href="/admin/export/customers" className="btn btn-outline btn-sm"><Download aria-hidden size={16} /> Export CSV</a>}
        </div>
      </div>
      <p className="mt-2 text-muted">Everyone you sell to, online or offline, saved by mobile number. {all.length} in total.</p>

      {sp.deleted && <p role="status" className="mt-4 rounded-xl border-2 border-garden bg-leaf-tint p-4 font-semibold">Customer deleted.</p>}
      <form role="search" className="mt-6 grid gap-3 rounded-2xl bg-paper p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
        <div><label htmlFor="cq" className="label">Search</label><input id="cq" name="q" defaultValue={q} placeholder="Name, shop, phone, GSTIN, city or tag" className="field" /></div>
        <div>
          <label htmlFor="cs" className="label">Sort by</label>
          <select id="cs" name="sort" defaultValue={sort} className="field">
            <option value="recent">Most recent</option>
            <option value="owes">Owes the most</option>
            <option value="spent">Most spent</option>
            <option value="orders">Most orders</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 pb-3">
          <label className="flex items-center gap-2"><input type="checkbox" name="wa" value="1" defaultChecked={wa === "1"} className="size-4 accent-[var(--color-garden)]" /><span className="font-semibold">WhatsApp OK</span></label>
          <label className="flex items-center gap-2"><input type="checkbox" name="owes" value="1" defaultChecked={owes === "1"} className="size-4 accent-[var(--color-garden)]" /><span className="font-semibold">Owes money</span></label>
        </div>
        <button className="btn btn-dark">Apply</button>
      </form>

      {list.length === 0 ? (
        <p className="mt-10 text-muted">{all.length === 0 ? "No customers yet. They appear here when someone places an order." : "No customers match."}</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl bg-paper">
          <table className="w-full min-w-[50rem] text-left">
            <thead>
              <tr className="border-b border-line text-sm text-muted">
                <th className="p-3 font-semibold">Customer</th>
                <th className="p-3 font-semibold">Phone</th>
                <th className="p-3 text-right font-semibold">Orders</th>
                <th className="p-3 text-right font-semibold">Spent</th>
                <th className="p-3 text-right font-semibold">Owes</th>
                <th className="p-3 font-semibold">Last order</th>
                <th className="p-3 font-semibold">WhatsApp</th>
                <th className="p-3"><span className="sr-only">Delete</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id} className="border-b border-line last:border-0">
                  <td className="p-3">
                    <Link href={`/admin/customers/${c.id}`} className="font-semibold underline underline-offset-4">{c.name}</Link>
                    <span className="block text-sm text-muted">{c.company ? `${c.company} · ` : ""}{c.addresses[0]?.city ?? ""}{c.tags.length > 0 ? ` · ${c.tags.join(", ")}` : ""}</span>
                  </td>
                  <td className="p-3">{c.phone}</td>
                  <td className="p-3 text-right tabular-nums">{c.orderCount}{c.openOrders > 0 && <span className="ml-1 text-xs font-bold text-chai-deep">({c.openOrders} open)</span>}</td>
                  <td className="p-3 text-right tabular-nums">{formatINR(c.spentPaise)}</td>
                  <td className={`p-3 text-right tabular-nums ${c.duePaise > 0 ? "font-bold" : "text-muted"} ${c.overLimit ? "text-chai-deep" : ""}`}>{c.duePaise > 0 ? formatINR(c.duePaise) : "–"}{c.overLimit ? <span className="block text-xs">over limit</span> : null}</td>
                  <td className="p-3 text-sm">{c.lastOrderAt ? formatShortDate(c.lastOrderAt) : "–"}</td>
                  <td className="p-3 text-sm">{c.whatsappOptIn ? "Agreed" : "No"}</td>
                  <td className="p-3 text-right">
                    {user && can(user.role, "delete") && <ConfirmDelete small action={deleteCustomerAction} id={c.id} phrase={c.name} title={`Delete ${c.name}?`} buttonLabel="Delete" confirmLabel="Delete customer">
                      <p>This can’t be undone. Their WhatsApp messages are removed too.</p>
                      <fieldset className="mt-3 grid gap-2">
                        <legend className="sr-only">What happens to their orders</legend>
                        <label className="flex items-start gap-2.5 text-ink"><input type="radio" name="mode" value="keep-orders" defaultChecked className="mt-1 size-4 accent-[var(--color-garden)]" /><span><strong>Keep their orders</strong> for my records, without the name, phone, email and street address.</span></label>
                        <label className="flex items-start gap-2.5 text-ink"><input type="radio" name="mode" value="delete-orders" className="mt-1 size-4 accent-[var(--color-garden)]" /><span><strong>Delete their orders too.</strong> Stock for orders not yet delivered is put back.</span></label>
                      </fieldset>
                    </ConfirmDelete>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center gap-3">
          {page > 1 && <Link href={qs(page - 1)} className="btn btn-outline btn-sm">Previous</Link>}
          <span className="text-sm text-muted">Page {page} of {pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="btn btn-outline btn-sm">Next</Link>}
        </nav>
      )}
    </div>
  );
}
