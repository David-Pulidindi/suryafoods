import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { computeBill, formatInvoiceNumber, financialYear, cleanPrefix } from "@/lib/billing";
import { GST_STATES, isValidGstin, stateName } from "@/lib/gst-states";
import { formatINR } from "@/lib/format";
import { ActionForm, Card } from "@/components/admin/ActionForm";
import { saveBillingAction } from "../../content-actions";

export const metadata = { title: "Billing and GST" };
export const dynamic = "force-dynamic";

export default async function BillingPage() {
  await requirePermission("settings");
  const s = await getSettings();
  const b = s.billing;
  const gstinOk = isValidGstin(s.business.gstin);
  const intra = computeBill([{ name: "Tea", variantLabel: "", hsn: b.defaultHsn, rateBp: b.defaultGstRateBp, unitPricePaise: 10500, qty: 2 }], 0, 4000, { gst: b.gstEnabled, inclusive: b.pricesIncludeGst, roundOff: b.roundOff, deliveryTaxable: b.deliveryTaxable, intra: true });
  const example = formatInvoiceNumber(cleanPrefix(b.invoicePrefix), financialYear(new Date().toISOString()), 1);

  return (
    <div className="max-w-4xl">
      <h1 className="t-h2">Billing and GST</h1>
      <p className="mb-8 mt-2 max-w-prose text-muted">How invoices are numbered and how tax is worked out. Changes apply to new sales only: invoices already issued never change.</p>
      <ActionForm action={saveBillingAction}>
        <Card title="GST" id="b-gst">
          <div className="grid gap-5">
            <label className="flex items-start gap-3">
              <input type="checkbox" name="gstEnabled" defaultChecked={b.gstEnabled} className="mt-1.5 size-4 accent-[var(--color-garden)]" />
              <span><span className="font-semibold">I am registered for GST: show GST on my invoices</span>
                <span className="hint block">{gstinOk ? <>Your GSTIN is <strong>{s.business.gstin}</strong>.</> : <>You need a valid GSTIN first. <Link href="/admin/settings" className="underline underline-offset-4">Add it in Settings</Link>.</>} If you aren’t registered, leave this off: invoices then show no tax.</span></span>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="stateCode" className="label">Your state</label>
                <select id="stateCode" name="stateCode" defaultValue={b.stateCode} className="field">{GST_STATES.map((st) => <option key={st.code} value={st.code}>{st.code} · {st.name}</option>)}</select>
                <p className="hint mt-1">Sales to customers in this state get CGST + SGST. Other states get IGST. {gstinOk && s.business.gstin.slice(0, 2) !== b.stateCode ? <strong className="text-chai-deep">Your GSTIN starts with {s.business.gstin.slice(0, 2)} ({stateName(s.business.gstin.slice(0, 2))}).</strong> : null}</p>
              </div>
              <div>
                <label htmlFor="gstRate" className="label">Usual GST rate (%)</label>
                <input id="gstRate" name="gstRate" inputMode="decimal" defaultValue={String(b.defaultGstRateBp / 100)} className="field" />
                <p className="hint mt-1">Used for every product unless you set a different rate on that product. Packaged tea is normally 5%: confirm with your accountant.</p>
              </div>
              <div>
                <label htmlFor="defaultHsn" className="label">Usual HSN code</label>
                <input id="defaultHsn" name="defaultHsn" inputMode="numeric" defaultValue={b.defaultHsn} className="field" />
                <p className="hint mt-1">Tea is 0902. Delivery is shown under 9965.</p>
              </div>
            </div>
            <fieldset>
              <legend className="label">For sales you enter yourself, are prices…</legend>
              <div className="grid gap-2">
                <label className="flex items-start gap-2.5"><input type="radio" name="pricesIncludeGst" value="inclusive" defaultChecked={b.pricesIncludeGst} className="mt-1 size-4 accent-[var(--color-garden)]" /><span><strong>Including GST</strong> (the shelf price: the tax is worked out from inside it)</span></label>
                <label className="flex items-start gap-2.5"><input type="radio" name="pricesIncludeGst" value="exclusive" defaultChecked={!b.pricesIncludeGst} className="mt-1 size-4 accent-[var(--color-garden)]" /><span><strong>Excluding GST</strong> (tax is added on top)</span></label>
              </div>
              <p className="hint mt-1">You can still change this on each sale. Website prices always include GST.</p>
            </fieldset>
            <label className="flex items-start gap-3"><input type="checkbox" name="deliveryTaxable" defaultChecked={b.deliveryTaxable} className="mt-1.5 size-4 accent-[var(--color-garden)]" /><span><span className="font-semibold">Charge GST on delivery</span><span className="hint block">Delivery you bill with the tea is normally taxed at the same rate as the tea. Ask your accountant if unsure.</span></span></label>
          </div>
        </Card>

        <Card title="Invoices" id="b-inv">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="invoicePrefix" className="label">Invoice number prefix</label>
              <input id="invoicePrefix" name="invoicePrefix" maxLength={4} defaultValue={b.invoicePrefix} className="field uppercase" />
              <p className="hint mt-1">Up to 4 letters or numbers. Numbers run one after another each April to March, like <strong>{example}</strong>. GST limits them to 16 characters.</p>
            </div>
            <div>
              <label htmlFor="lowStock" className="label">Warn when stock is this low</label>
              <input id="lowStock" name="lowStock" inputMode="numeric" defaultValue={b.lowStock} className="field" />
            </div>
            <label className="flex items-start gap-3 sm:col-span-2"><input type="checkbox" name="roundOff" defaultChecked={b.roundOff} className="mt-1.5 size-4 accent-[var(--color-garden)]" /><span><span className="font-semibold">Round sales you enter to the nearest rupee</span><span className="hint block">The round-off is shown on the invoice.</span></span></label>
            <label className="flex items-start gap-3 sm:col-span-2"><input type="checkbox" name="autoInvoiceOnConfirm" defaultChecked={b.autoInvoiceOnConfirm} className="mt-1.5 size-4 accent-[var(--color-garden)]" /><span><span className="font-semibold">Make the invoice when I confirm a website order</span><span className="hint block">It needs the delivery charge to be set first. Otherwise use “Make invoice now” on the order.</span></span></label>
            <div className="sm:col-span-2"><label htmlFor="bankDetails" className="label">Bank details to print on invoices <span className="hint font-normal">(optional)</span></label><textarea id="bankDetails" name="bankDetails" defaultValue={b.bankDetails} maxLength={300} className="field" style={{ minHeight: "5rem" }} placeholder={"Account name\nBank and branch\nAccount number · IFSC"} /></div>
            <div><label htmlFor="upiId" className="label">UPI ID <span className="hint font-normal">(optional)</span></label><input id="upiId" name="upiId" defaultValue={b.upiId} className="field" placeholder="name@bank" autoComplete="off" /></div>
            <div className="sm:col-span-2"><label htmlFor="terms" className="label">Terms at the bottom of invoices <span className="hint font-normal">(optional)</span></label><textarea id="terms" name="terms" defaultValue={b.terms} maxLength={600} className="field" style={{ minHeight: "5rem" }} placeholder="e.g. Goods once sold are not returnable. Subject to Rajahmundry jurisdiction." /></div>
          </div>
        </Card>

        <Card title="Worked example" id="b-ex">
          <p className="text-sm text-muted">Two packs at ₹105.00 each plus ₹40 delivery, sold in your state, with the settings above (saved ones, not the form):</p>
          <dl className="mt-3 max-w-sm space-y-1.5 text-sm">
            <div className="flex justify-between"><dt>Items</dt><dd className="tabular-nums">{formatINR(intra.grossPaise)}</dd></div>
            <div className="flex justify-between"><dt>Delivery</dt><dd className="tabular-nums">{formatINR(4000)}</dd></div>
            {b.gstEnabled && <><div className="flex justify-between"><dt>Taxable value</dt><dd className="tabular-nums">{formatINR(intra.taxablePaise)}</dd></div><div className="flex justify-between"><dt>CGST</dt><dd className="tabular-nums">{formatINR(intra.cgstPaise)}</dd></div><div className="flex justify-between"><dt>SGST</dt><dd className="tabular-nums">{formatINR(intra.sgstPaise)}</dd></div></>}
            {intra.roundOffPaise !== 0 && <div className="flex justify-between"><dt>Round off</dt><dd className="tabular-nums">{formatINR(intra.roundOffPaise)}</dd></div>}
            <div className="flex justify-between border-t-2 border-ink pt-1.5 text-base font-bold"><dt>Total</dt><dd className="tabular-nums">{formatINR(intra.totalPaise)}</dd></div>
          </dl>
        </Card>
      </ActionForm>
    </div>
  );
}
