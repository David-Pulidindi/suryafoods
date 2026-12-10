import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { ActionForm, Card } from "@/components/admin/ActionForm";
import { createCustomerAction } from "../../../sales-actions";

export const metadata = { title: "Add customer" };

export default async function NewCustomerPage() {
  await requirePermission("sales");
  return (
    <div className="max-w-3xl">
      <Link href="/admin/customers" className="text-sm font-semibold text-garden underline underline-offset-4">All customers</Link>
      <h1 className="t-h2 mt-3">Add a customer</h1>
      <p className="mt-2 max-w-prose text-muted">For shops, wholesalers and regulars who buy by phone or in person. If the mobile number is already saved, that customer is updated instead of duplicated.</p>

      <Card title="Customer details" id="nc" className="mt-6">
        <ActionForm action={createCustomerAction} submitLabel="Save customer" sticky={false}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="name" className="label">Name</label><input id="name" name="name" required autoComplete="off" className="field" /></div>
            <div><label htmlFor="phone" className="label">Mobile number</label><input id="phone" name="phone" inputMode="tel" required autoComplete="off" className="field" aria-describedby="ph-h" /><p id="ph-h" className="hint mt-1">10 digits. This is how the customer is found later.</p></div>
            <div><label htmlFor="type" className="label">Customer type</label><select id="type" name="type" className="field"><option value="retail">Retail</option><option value="wholesale">Wholesale / shop</option></select></div>
            <div><label htmlFor="company" className="label">Shop or company name <span className="hint font-normal">(optional)</span></label><input id="company" name="company" maxLength={80} className="field" /></div>
            <div><label htmlFor="gstin" className="label">GSTIN <span className="hint font-normal">(optional)</span></label><input id="gstin" name="gstin" maxLength={15} autoCapitalize="characters" className="field uppercase" aria-describedby="gs-h" /><p id="gs-h" className="hint mt-1">Shown on their invoices, and decides CGST+SGST or IGST.</p></div>
            <div><label htmlFor="creditLimit" className="label">Credit limit (₹) <span className="hint font-normal">(optional)</span></label><input id="creditLimit" name="creditLimit" inputMode="decimal" className="field" aria-describedby="cl-h" /><p id="cl-h" className="hint mt-1">You’ll see a warning when what they owe goes above this.</p></div>
            <div className="sm:col-span-2"><label htmlFor="email" className="label">Email <span className="hint font-normal">(optional)</span></label><input id="email" name="email" type="email" className="field" /></div>
            <fieldset className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
              <legend className="label">Address <span className="hint font-normal">(optional)</span></legend>
              <div className="sm:col-span-2"><label htmlFor="line1" className="label">Street address</label><input id="line1" name="line1" maxLength={120} className="field" /></div>
              <div><label htmlFor="city" className="label">Town / city</label><input id="city" name="city" maxLength={60} className="field" /></div>
              <div><label htmlFor="state" className="label">State</label><input id="state" name="state" defaultValue="Andhra Pradesh" maxLength={40} className="field" /></div>
              <div><label htmlFor="pin" className="label">PIN code</label><input id="pin" name="pin" inputMode="numeric" maxLength={6} className="field" /></div>
            </fieldset>
            <div className="sm:col-span-2"><label htmlFor="notes" className="label">Private notes <span className="hint font-normal">(optional)</span></label><textarea id="notes" name="notes" maxLength={2000} className="field" /></div>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
