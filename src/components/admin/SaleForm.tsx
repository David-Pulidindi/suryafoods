"use client";

import { useMemo, useState } from "react";
import { Loader2, Plus, Search, Trash2, CheckCircle2, CircleAlert } from "lucide-react";
import { INDIAN_STATES } from "@/content/states";
import { computeBill, type BillLineIn } from "@/lib/billing";
import { formatINR, rupeesToPaise } from "@/lib/format";
import { gstinState, isValidGstin, stateCodeFromName } from "@/lib/gst-states";
import { createSaleAction } from "@/app/admin/sales-actions";
import { useFormAction } from "../useFormAction";

export interface SaleVariant {
  id: string;
  label: string;
  pricePaise: number | null;
  stock: number | null;
  hsn: string;
  rateBp: number;
}
export interface SaleProduct {
  id: string;
  name: string;
  variants: SaleVariant[];
}
export interface SaleCustomer {
  id: string;
  name: string;
  phone: string;
  company?: string;
  gstin?: string;
  state?: string;
  duePaise: number;
}
export interface SaleSettings {
  gstEnabled: boolean;
  stateCode: string;
  stateName: string;
  pricesIncludeGst: boolean;
  roundOff: boolean;
  deliveryTaxable: boolean;
}

const METHODS = [
  ["cash", "Cash"],
  ["upi", "UPI"],
  ["card", "Card"],
  ["bank", "Bank transfer"],
  ["cheque", "Cheque"],
  ["other", "Other"],
] as const;

const CHANNELS = [
  ["counter", "Counter (walk-in)"],
  ["phone", "Phone / WhatsApp order"],
  ["wholesale", "Wholesale / trader"],
  ["other", "Other"],
] as const;

let nextKey = 1;
const blankLine = () => ({ key: nextKey++, pick: "", qty: "1", price: "" });

export function SaleForm({ products, customers, settings, initialCustomerId }: { products: SaleProduct[]; customers: SaleCustomer[]; settings: SaleSettings; initialCustomerId?: string }) {
  const { state, onSubmit, pending } = useFormAction(createSaleAction);
  const initial = customers.find((c) => c.id === initialCustomerId);

  const [channel, setChannel] = useState<(typeof CHANNELS)[number][0]>("counter");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<SaleCustomer | null>(initial ?? null);
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [company, setCompany] = useState(initial?.company ?? "");
  const [gstin, setGstin] = useState(initial?.gstin ?? "");
  const [email, setEmail] = useState("");
  const [custState, setCustState] = useState(initial?.state || settings.stateName);
  const [addr, setAddr] = useState({ line1: "", line2: "", city: "", pin: "" });
  const [lines, setLines] = useState([blankLine()]);
  const [discount, setDiscount] = useState("");
  const [delivery, setDelivery] = useState("");
  const [inclusive, setInclusive] = useState(settings.pricesIncludeGst);
  const [received, setReceived] = useState("");
  const [method, setMethod] = useState<(typeof METHODS)[number][0]>("cash");
  const [reference, setReference] = useState("");
  const [handedOver, setHandedOver] = useState(true);
  const [notes, setNotes] = useState("");
  const [internalNote, setInternalNote] = useState("");

  const variants = useMemo(() => {
    const m = new Map<string, { product: SaleProduct; variant: SaleVariant }>();
    for (const p of products) for (const v of p.variants) m.set(`${p.id}|${v.id}`, { product: p, variant: v });
    return m;
  }, [products]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    return customers.filter((c) => [c.name, c.phone, c.company ?? ""].join(" ").toLowerCase().includes(q)).slice(0, 6);
  }, [search, customers]);

  const choose = (c: SaleCustomer) => {
    setPicked(c);
    setName(c.name);
    setPhone(c.phone);
    setCompany(c.company ?? "");
    setGstin(c.gstin ?? "");
    setCustState(c.state || settings.stateName);
    setSearch("");
  };
  const clearCustomer = () => {
    setPicked(null);
    setName("");
    setPhone("");
    setCompany("");
    setGstin("");
    setCustState(settings.stateName);
  };

  // Work out the bill the same way the server will.
  const gstinOk = gstin.trim() === "" || isValidGstin(gstin);
  const supply = (gstin.trim() && gstinOk ? gstinState(gstin) : "") || stateCodeFromName(custState) || settings.stateCode;
  const intra = supply === settings.stateCode;
  const priced = lines.map((l) => {
    const hit = variants.get(l.pick);
    const qty = Number(l.qty);
    const custom = l.price.trim() === "" ? null : rupeesToPaise(l.price);
    const unit = custom === null ? (hit?.variant.pricePaise ?? null) : custom;
    return { l, hit, qty, custom, unit, valid: !!hit && Number.isInteger(qty) && qty > 0 && unit !== null && !Number.isNaN(unit) && unit > 0 };
  });
  const billLines: BillLineIn[] = priced
    .filter((p) => p.valid)
    .map((p) => ({ name: p.hit!.product.name, variantLabel: p.hit!.variant.label, hsn: p.hit!.variant.hsn, rateBp: p.hit!.variant.rateBp, unitPricePaise: p.unit as number, qty: p.qty }));
  const disc = rupeesToPaise(discount);
  const del = rupeesToPaise(delivery);
  const discPaise = disc === null || Number.isNaN(disc) ? 0 : disc;
  const delPaise = del === null || Number.isNaN(del) ? 0 : del;
  const bill = computeBill(billLines, discPaise, delPaise, { gst: settings.gstEnabled, inclusive, roundOff: settings.roundOff, deliveryTaxable: settings.deliveryTaxable, intra });
  const rec = rupeesToPaise(received);
  const recPaise = rec === null || Number.isNaN(rec) ? 0 : rec;
  const balance = Math.max(0, bill.totalPaise - recPaise);

  const stockWarn = priced.filter((p) => p.hit && p.hit.variant.stock !== null && p.valid && p.qty > (p.hit.variant.stock ?? 0)).map((p) => `${p.hit!.product.name}${p.hit!.variant.label ? " " + p.hit!.variant.label : ""}`);
  const problems: string[] = [];
  if (billLines.length === 0) problems.push("Add at least one item.");
  if (priced.some((p) => p.l.pick && !p.valid)) problems.push("Check the quantity and price of each item.");
  if (!gstinOk) problems.push("The GSTIN doesn’t look right.");
  if (Number.isNaN(disc) || Number.isNaN(del) || Number.isNaN(rec)) problems.push("Check the amounts. Use numbers like 120 or 120.50.");
  if (discPaise > bill.grossPaise) problems.push("The discount is more than the items cost.");
  if (recPaise > bill.totalPaise) problems.push("The amount received is more than the total.");
  if (stockWarn.length) problems.push(`Not enough stock: ${stockWarn.join(", ")}.`);

  const payload = JSON.stringify({
    channel,
    customer: { name, phone, email, gstin, company, line1: addr.line1, line2: addr.line2, city: addr.city, state: custState, pin: addr.pin },
    lines: priced.filter((p) => p.valid).map((p) => ({ productId: p.hit!.product.id, variantId: p.hit!.variant.id, qty: p.qty, unitPricePaise: p.custom })),
    discountPaise: discPaise,
    deliveryPaise: delPaise,
    inclusive,
    payment: { amountPaise: recPaise, method, reference },
    handedOver,
    notes,
    internalNote,
  });

  const section = "rounded-2xl bg-paper p-5 md:p-6";
  const fe = state.fieldErrors ?? {};

  return (
    <form onSubmit={onSubmit} className="grid gap-5 lg:grid-cols-[1fr_22rem] lg:items-start" noValidate>
      <input type="hidden" name="payload" value={payload} />
      <div className="grid gap-5">
        {state.error && (
          <div role="alert" className="rounded-xl border-2 border-chai bg-chai-tint p-4 font-semibold text-chai-deep">
            {state.error}
          </div>
        )}

        <section aria-labelledby="s-cust" className={section}>
          <h2 id="s-cust" className="t-h3">Customer</h2>
          <p className="hint mt-1">A walk-in who doesn’t want to share details? Leave this empty: the sale still gets an invoice.</p>
          {picked ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-mist p-3">
              <p className="text-sm"><strong>{picked.name}</strong> · {picked.phone}{picked.duePaise > 0 ? <span className="ml-2 rounded-full bg-sun-soft px-2 py-0.5 font-bold text-ink">owes {formatINR(picked.duePaise)}</span> : null}</p>
              <button type="button" className="btn btn-outline btn-sm" onClick={clearCustomer}>Change customer</button>
            </div>
          ) : (
            <div className="mt-4">
              <label htmlFor="cs" className="label">Find an existing customer</label>
              <div className="relative">
                <Search aria-hidden size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input id="cs" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, shop or mobile number" autoComplete="off" className="field pl-10" />
              </div>
              {matches.length > 0 && (
                <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
                  {matches.map((c) => (
                    <li key={c.id}>
                      <button type="button" onClick={() => choose(c)} className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-mist">
                        <span><strong>{c.name}</strong>{c.company ? <span className="text-muted"> · {c.company}</span> : null}<span className="block text-sm text-muted">{c.phone}</span></span>
                        {c.duePaise > 0 && <span className="text-sm font-bold">owes {formatINR(c.duePaise)}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {search.trim().length >= 2 && matches.length === 0 && <p className="hint mt-2">No match. Fill in the details below to add them as a new customer.</p>}
            </div>
          )}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="c-name" className="label">Name</label><input id="c-name" value={name} onChange={(e) => setName(e.target.value)} readOnly={!!picked} className="field" autoComplete="off" /></div>
            <div>
              <label htmlFor="c-phone" className="label">Mobile number</label>
              <input id="c-phone" value={phone} onChange={(e) => setPhone(e.target.value)} readOnly={!!picked} inputMode="tel" className="field" autoComplete="off" aria-invalid={fe["customer"] ? true : undefined} />
              {!picked && phone.trim() !== "" && <p className="hint mt-1">Saved to the customer database so you can find them next time.</p>}
            </div>
            <div><label htmlFor="c-company" className="label">Shop / company <span className="hint font-normal">(optional)</span></label><input id="c-company" value={company} onChange={(e) => setCompany(e.target.value)} className="field" autoComplete="off" /></div>
            <div>
              <label htmlFor="c-gstin" className="label">GSTIN <span className="hint font-normal">(business customers)</span></label>
              <input id="c-gstin" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} maxLength={15} className="field uppercase" autoComplete="off" aria-invalid={!gstinOk ? true : undefined} aria-describedby="c-gstin-h" />
              <p id="c-gstin-h" className={`mt-1 flex items-center gap-1.5 text-sm ${!gstinOk ? "font-semibold text-chai-deep" : "text-muted"}`}>
                {gstin.trim() === "" ? "Leave blank for a normal customer." : gstinOk ? (<><CheckCircle2 aria-hidden size={15} className="text-garden" /> Valid. Supply is to state code {gstinState(gstin)}.</>) : (<><CircleAlert aria-hidden size={15} /> Not a valid GSTIN yet.</>)}
              </p>
            </div>
            <div>
              <label htmlFor="c-state" className="label">State of the buyer</label>
              <select id="c-state" value={custState} onChange={(e) => setCustState(e.target.value)} className="field">{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}</select>
              {settings.gstEnabled && <p className="hint mt-1">{intra ? "Same state: CGST + SGST." : "Other state: IGST."}</p>}
            </div>
            <div><label htmlFor="c-email" className="label">Email <span className="hint font-normal">(optional)</span></label><input id="c-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field" autoComplete="off" /></div>
          </div>
          <details className="mt-4 rounded-xl border border-line p-3">
            <summary className="cursor-pointer font-semibold">Address (optional, for delivery or the invoice)</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><label htmlFor="a1" className="label">House no. and street</label><input id="a1" value={addr.line1} onChange={(e) => setAddr({ ...addr, line1: e.target.value })} className="field" /></div>
              <div><label htmlFor="a2" className="label">Area or landmark</label><input id="a2" value={addr.line2} onChange={(e) => setAddr({ ...addr, line2: e.target.value })} className="field" /></div>
              <div><label htmlFor="a3" className="label">City or town</label><input id="a3" value={addr.city} onChange={(e) => setAddr({ ...addr, city: e.target.value })} className="field" /></div>
              <div><label htmlFor="a4" className="label">PIN code</label><input id="a4" value={addr.pin} onChange={(e) => setAddr({ ...addr, pin: e.target.value })} inputMode="numeric" maxLength={6} className="field" /></div>
            </div>
          </details>
        </section>

        <section aria-labelledby="s-items" className={section}>
          <h2 id="s-items" className="t-h3">Items</h2>
          <div className="mt-4 grid gap-4">
            {priced.map((p, i) => {
              const cat = p.hit?.variant.pricePaise ?? null;
              return (
                <div key={p.l.key} className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-[1fr_5.5rem_8rem_auto] sm:items-end">
                  <div>
                    <label htmlFor={`i-${p.l.key}`} className="label">Tea and pack</label>
                    <select id={`i-${p.l.key}`} value={p.l.pick} onChange={(e) => setLines((ls) => ls.map((x) => (x.key === p.l.key ? { ...x, pick: e.target.value, price: "" } : x)))} className="field">
                      <option value="">Choose…</option>
                      {products.map((pr) => (
                        <optgroup key={pr.id} label={pr.name}>
                          {pr.variants.map((v) => (
                            <option key={v.id} value={`${pr.id}|${v.id}`} disabled={v.stock !== null && v.stock <= 0}>
                              {v.label || "Standard pack"}{v.pricePaise !== null ? ` · ${formatINR(v.pricePaise)}` : " · no price"}{v.stock !== null ? ` · ${v.stock} left` : ""}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div><label htmlFor={`q-${p.l.key}`} className="label">Qty</label><input id={`q-${p.l.key}`} value={p.l.qty} onChange={(e) => setLines((ls) => ls.map((x) => (x.key === p.l.key ? { ...x, qty: e.target.value } : x)))} inputMode="numeric" className="field" /></div>
                  <div>
                    <label htmlFor={`p-${p.l.key}`} className="label">Price each (₹)</label>
                    <input id={`p-${p.l.key}`} value={p.l.price} onChange={(e) => setLines((ls) => ls.map((x) => (x.key === p.l.key ? { ...x, price: e.target.value } : x)))} inputMode="decimal" placeholder={cat !== null ? String(cat / 100) : "Enter price"} className="field" />
                  </div>
                  <button type="button" disabled={lines.length === 1} className="btn btn-outline btn-sm" onClick={() => setLines((ls) => ls.filter((x) => x.key !== p.l.key))} aria-label={`Remove item ${i + 1}`}><Trash2 aria-hidden size={16} /></button>
                  {p.valid && (
                    <p className="text-sm text-muted sm:col-span-4">
                      {p.qty} × {formatINR(p.unit as number)} = <strong className="text-ink">{formatINR(p.qty * (p.unit as number))}</strong>
                      {p.custom !== null && cat !== null && p.custom !== cat ? <span className="ml-2 rounded-full bg-sun-soft px-2 py-0.5 font-semibold text-ink">price changed from {formatINR(cat)}</span> : null}
                      {settings.gstEnabled ? <span className="ml-2">· GST {p.hit!.variant.rateBp / 100}% · HSN {p.hit!.variant.hsn}</span> : null}
                    </p>
                  )}
                </div>
              );
            })}
            <div><button type="button" className="btn btn-outline btn-sm" onClick={() => setLines((ls) => [...ls, blankLine()])}><Plus aria-hidden size={16} /> Add another item</button></div>
          </div>
        </section>

        <section aria-labelledby="s-pay" className={section}>
          <h2 id="s-pay" className="t-h3">Charges, payment and handover</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="disc" className="label">Discount (₹)</label><input id="disc" value={discount} onChange={(e) => setDiscount(e.target.value)} inputMode="decimal" placeholder="0" className="field" /></div>
            <div><label htmlFor="del" className="label">Delivery charge (₹)</label><input id="del" value={delivery} onChange={(e) => setDelivery(e.target.value)} inputMode="decimal" placeholder="0" className="field" /></div>
            {settings.gstEnabled && (
              <fieldset className="sm:col-span-2">
                <legend className="label">The prices above</legend>
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                  <label className="flex items-center gap-2"><input type="radio" name="incl" checked={inclusive} onChange={() => setInclusive(true)} className="size-4 accent-[var(--color-garden)]" /> already include GST (retail)</label>
                  <label className="flex items-center gap-2"><input type="radio" name="incl" checked={!inclusive} onChange={() => setInclusive(false)} className="size-4 accent-[var(--color-garden)]" /> don’t include GST: add it on top (business customers)</label>
                </div>
              </fieldset>
            )}
            <div>
              <label htmlFor="rec" className="label">Received now (₹)</label>
              <div className="flex gap-2">
                <input id="rec" value={received} onChange={(e) => setReceived(e.target.value)} inputMode="decimal" placeholder="0" className="field" aria-describedby="rec-h" />
                <button type="button" className="btn btn-outline btn-sm shrink-0" onClick={() => setReceived(String(bill.totalPaise / 100))} disabled={bill.totalPaise <= 0}>Full</button>
              </div>
              <p id="rec-h" className="hint mt-1">Leave blank to put the whole amount on their account.</p>
            </div>
            <div><label htmlFor="meth" className="label">Paid by</label><select id="meth" value={method} onChange={(e) => setMethod(e.target.value as typeof method)} className="field">{METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
            <div><label htmlFor="ref" className="label">Reference <span className="hint font-normal">(UPI ID, cheque no.)</span></label><input id="ref" value={reference} onChange={(e) => setReference(e.target.value)} className="field" autoComplete="off" /></div>
            <div><label htmlFor="chan" className="label">Sale type</label><select id="chan" value={channel} onChange={(e) => { const v = e.target.value as typeof channel; setChannel(v); setHandedOver(v === "counter"); }} className="field">{CHANNELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
            <label className="flex items-start gap-3 sm:col-span-2"><input type="checkbox" checked={handedOver} onChange={(e) => setHandedOver(e.target.checked)} className="mt-1.5 size-4 accent-[var(--color-garden)]" /><span><span className="font-semibold">Goods handed over now</span><span className="hint block">Marks the order delivered. Untick for a phone order that still has to be packed and sent.</span></span></label>
            <div><label htmlFor="n1" className="label">Note on the invoice <span className="hint font-normal">(optional)</span></label><textarea id="n1" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} className="field" style={{ minHeight: "4.5rem" }} /></div>
            <div><label htmlFor="n2" className="label">Private note <span className="hint font-normal">(team only)</span></label><textarea id="n2" value={internalNote} onChange={(e) => setInternalNote(e.target.value)} maxLength={1000} className="field" style={{ minHeight: "4.5rem" }} /></div>
          </div>
        </section>
      </div>

      <aside aria-labelledby="s-sum" className="rounded-2xl bg-paper p-5 shadow-sm lg:sticky lg:top-6 md:p-6">
        <h2 id="s-sum" className="t-h3">Bill</h2>
        <dl className="mt-4 space-y-1.5 text-sm">
          <Row k="Items" v={formatINR(bill.grossPaise)} />
          {bill.discountPaise > 0 && <Row k="Discount" v={`− ${formatINR(bill.discountPaise)}`} />}
          {settings.gstEnabled && (
            <>
              <Row k="Taxable value" v={formatINR(bill.taxablePaise - (bill.delivery?.taxablePaise ?? 0))} />
              {intra ? (
                <>
                  <Row k="CGST" v={formatINR(bill.cgstPaise)} />
                  <Row k="SGST" v={formatINR(bill.sgstPaise)} />
                </>
              ) : (
                <Row k="IGST" v={formatINR(bill.igstPaise)} />
              )}
            </>
          )}
          {bill.delivery && <Row k="Delivery" v={formatINR(bill.delivery.unitPricePaise)} />}
          {bill.roundOffPaise !== 0 && <Row k="Round off" v={`${bill.roundOffPaise > 0 ? "+" : "−"} ${formatINR(Math.abs(bill.roundOffPaise))}`} />}
        </dl>
        {settings.gstEnabled && !inclusive && <p className="hint mt-2">GST is added on top of the item prices.</p>}
        <div className="mt-3 flex items-baseline justify-between border-t-2 border-ink pt-3" aria-live="polite">
          <span className="text-lg font-bold">Total</span>
          <span className="font-display text-3xl font-bold tabular-nums">{formatINR(bill.totalPaise)}</span>
        </div>
        <dl className="mt-3 space-y-1.5 text-sm">
          <Row k="Received" v={formatINR(recPaise)} />
          <div className="flex justify-between font-bold"><dt>{balance > 0 ? "Balance on account" : "Fully paid"}</dt><dd className="tabular-nums">{balance > 0 ? formatINR(balance) : "✓"}</dd></div>
        </dl>
        {!settings.gstEnabled && <p className="hint mt-3">GST is switched off in Billing settings, so no tax is shown.</p>}
        {problems.length > 0 && (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-chai-deep" aria-label="Things to fix">
            {problems.map((m) => <li key={m}>{m}</li>)}
          </ul>
        )}
        <button type="submit" className="btn btn-primary mt-4 w-full" disabled={pending || problems.length > 0}>
          {pending && <Loader2 aria-hidden size={18} className="animate-spin" />}
          {pending ? "Saving…" : "Save sale and make invoice"}
        </button>
      </aside>
    </form>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{k}</dt>
      <dd className="tabular-nums">{v}</dd>
    </div>
  );
}
