import { hasPermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { filterOrders, listOrders } from "@/lib/orders";
import { listCustomers } from "@/lib/customers";
import { buildAccounts, buildDues } from "@/lib/accounts";
import { readDbShared } from "@/lib/db";
import { customersCsv, duesCsv, expensesCsv, hsnCsv, ordersCsv, salesRegisterCsv } from "@/lib/csv";
import { istDate } from "@/lib/order-calc";

export const dynamic = "force-dynamic";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** CSV downloads. They hold customer details and money figures, so they need the "accounts" permission, and each one is logged. */
export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  if (!(await hasPermission("accounts"))) return new Response("You don’t have access to downloads.", { status: 403, headers: { "Cache-Control": "no-store" } });
  const { kind } = await params;
  const sp = new URL(req.url).searchParams;
  const today = istDate(new Date().toISOString());
  const from = DATE.test(sp.get("from") ?? "") ? (sp.get("from") as string) : today.slice(0, 8) + "01";
  const to = DATE.test(sp.get("to") ?? "") ? (sp.get("to") as string) : today;
  let body: string;
  if (kind === "orders") {
    body = ordersCsv(filterOrders(await listOrders(), { status: sp.get("status") ?? "", payment: sp.get("payment") ?? "", q: sp.get("q") ?? "", from: sp.get("from") ?? "", to: sp.get("to") ?? "" }));
  } else if (kind === "customers") {
    body = customersCsv(await listCustomers());
  } else if (kind === "sales" || kind === "hsn") {
    const db = await readDbShared();
    const a = buildAccounts(db.orders, db.expenses, { from, to });
    body = kind === "sales" ? salesRegisterCsv(a) : hsnCsv(a);
  } else if (kind === "expenses") {
    const db = await readDbShared();
    body = expensesCsv(db.expenses.filter((e) => e.date >= from && e.date <= to));
  } else if (kind === "dues") {
    body = duesCsv(buildDues((await readDbShared()).orders).rows);
  } else {
    return new Response("Not found", { status: 404 });
  }
  await audit("Export downloaded", `${kind}${["sales", "hsn", "expenses"].includes(kind) ? ` ${from} to ${to}` : ""}`);
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="surya-${kind}-${today}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
