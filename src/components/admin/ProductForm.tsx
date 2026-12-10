"use client";

import { useState } from "react";
import { useFormAction } from "../useFormAction";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { saveProductAction, type ActionState } from "@/app/admin/actions";
import { FLAVOUR_KEYS, type Product } from "@/lib/types";
import { ImageUploader } from "./ImageUploader";

const FLAVOUR_LABEL: Record<string, string> = { classic: "Classic", cardamom: "Cardamom (Elaichi)", masala: "Masala", ginger: "Ginger" };

const newId = () => "v_" + Math.random().toString(16).slice(2, 8);

interface Row {
  key: string;
  id: string;
  label: string;
  price: string;
  stock: string;
  cost: string;
}

function toRows(p: Product | null): Row[] {
  if (!p) { const id = newId(); return [{ key: id, id, label: "", price: "", stock: "", cost: "" }]; }
  return p.variants.map((v) => ({
    key: v.id,
    id: v.id,
    label: v.label,
    price: v.pricePaise === null ? "" : String(v.pricePaise / 100),
    stock: v.stock === null ? "" : String(v.stock),
    cost: v.costPaise == null ? "" : String(v.costPaise / 100),
  }));
}

export function ProductForm({ product, created, brands = [] }: { product: Product | null; created?: boolean; brands?: string[] }) {
  const { state, onSubmit, pending } = useFormAction(saveProductAction);
  const [rows, setRows] = useState<Row[]>(() => toRows(product));
  const fe = state.fieldErrors ?? {};
  const p = product;

  const err = (k: string) => fe[k] && <p id={`pf-err-${k}`} className="error-text">{fe[k]}</p>;
  const inv = (k: string) => ({ "aria-invalid": fe[k] ? true : undefined, "aria-describedby": fe[k] ? `pf-err-${k}` : undefined }) as const;
  const patch = (key: string, field: keyof Row, value: string) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));

  return (
    <form onSubmit={onSubmit} className="grid gap-10">
      {p && <input type="hidden" name="id" value={p.id} />}

      {(state.ok || created) && !state.error && (
        <p role="status" className="rounded-md border-2 border-garden bg-leaf-tint p-4 font-semibold">
          {state.message ?? "Product created. You can add the details below."}
        </p>
      )}
      {state.error && <p role="alert" className="rounded-md border-2 border-chai bg-chai-tint p-4 font-semibold text-chai-deep">{state.error}</p>}

      <section className="grid gap-5 rounded-2xl bg-paper p-6">
        <h2 className="t-h3">Basics</h2>
        <div>
          <label htmlFor="name" className="label">Name</label>
          <input id="name" name="name" defaultValue={p?.name} required className="field" {...inv("name")} />
          {err("name")}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="brand" className="label">Brand</label>
            <input id="brand" name="brand" list="brand-list" defaultValue={p?.brand ?? brands[0] ?? ""} required className="field" {...inv("brand")} />
            <datalist id="brand-list">{[...new Set(["3 Star", "One Horse", ...brands])].map((b) => <option key={b} value={b} />)}</datalist>
            {err("brand")}
          </div>
          <div>
            <label htmlFor="flavour" className="label">Flavour</label>
            <select id="flavour" name="flavour" defaultValue={p?.flavour ?? "classic"} className="field">
              {FLAVOUR_KEYS.map((f) => <option key={f} value={f}>{FLAVOUR_LABEL[f]}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="tagline" className="label">One-line summary</label>
          <input id="tagline" name="tagline" defaultValue={p?.tagline} maxLength={140} className="field" {...inv("tagline")} />
          <p className="hint mt-1">Shown on product tiles.</p>
          {err("tagline")}
        </div>
        <div>
          <label htmlFor="description" className="label">Description</label>
          <textarea id="description" name="description" defaultValue={p?.description} required className="field" style={{ minHeight: "9rem" }} {...inv("description")} />
          {err("description")}
        </div>
      </section>

      <section className="grid gap-5 rounded-2xl bg-paper p-6">
        <h2 className="t-h3">Flavour and ingredients</h2>
        <div>
          <label htmlFor="flavourNote" className="label">Flavour note</label>
          <input id="flavourNote" name="flavourNote" defaultValue={p?.flavourNote} className="field" {...inv("flavourNote")} />
          <p className="hint mt-1">A short line about the taste, shown next to the flavour indicator.</p>
          {err("flavourNote")}
        </div>
        <div>
          <label htmlFor="ingredients" className="label">Ingredients</label>
          <input id="ingredients" name="ingredients" defaultValue={p?.ingredients} className="field" {...inv("ingredients")} />
          {err("ingredients")}
        </div>
        <label className="flex items-start gap-3">
          <input type="checkbox" name="ingredientsVerified" defaultChecked={p?.ingredientsVerified} className="mt-1.5 size-4 accent-[var(--color-garden)]" />
          <span>
            <span className="font-semibold">I checked these ingredients against the printed pack.</span>
            <span className="hint block">Until this is ticked, the website says “listed from the product name; please check the pack”.</span>
          </span>
        </label>
      </section>

      <section className="grid gap-5 rounded-2xl bg-paper p-6">
        <h2 className="t-h3">Pack sizes, prices and stock</h2>
        <p className="hint">Customers can only order a pack size that has a price. Leave stock blank if you don’t want to count stock for that size. “Your cost” is what one pack costs you. It is never shown to customers or staff, and is used to work out profit.</p>
        <div className="grid gap-4">
          {rows.map((r, i) => (
            <fieldset key={r.key} className="grid gap-3 rounded-md border border-line p-4 sm:grid-cols-[1.3fr_1fr_1fr_1fr_auto] sm:items-end">
              <legend className="sr-only">Pack size {i + 1}</legend>
              <input type="hidden" name="variantId" value={r.id} />
              <div>
                <label htmlFor={`vl-${r.key}`} className="label">Pack size</label>
                <input id={`vl-${r.key}`} name="variantLabel" value={r.label} onChange={(e) => patch(r.key, "label", e.target.value)} placeholder="e.g. 250 g" className="field" />
              </div>
              <div>
                <label htmlFor={`vp-${r.key}`} className="label">Price (₹)</label>
                <input id={`vp-${r.key}`} name="variantPrice" value={r.price} onChange={(e) => patch(r.key, "price", e.target.value)} inputMode="decimal" placeholder="Not set" className="field" />
              </div>
              <div>
                <label htmlFor={`vc-${r.key}`} className="label">Your cost (₹)</label>
                <input id={`vc-${r.key}`} name="variantCost" value={r.cost} onChange={(e) => patch(r.key, "cost", e.target.value)} inputMode="decimal" placeholder="For profit" className="field" />
              </div>
              <div>
                <label htmlFor={`vs-${r.key}`} className="label">Stock</label>
                <input id={`vs-${r.key}`} name="variantStock" value={r.stock} onChange={(e) => patch(r.key, "stock", e.target.value)} inputMode="numeric" placeholder="Not counted" className="field" />
              </div>
              <button type="button" disabled={rows.length === 1} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="btn btn-outline btn-sm" aria-label={`Remove pack size ${i + 1}`}>
                <Trash2 aria-hidden size={16} /> Remove
              </button>
            </fieldset>
          ))}
        </div>
        {err("variants")}
        <div>
          <button type="button" onClick={() => setRows((rs) => { const id = newId(); return [...rs, { key: id, id, label: "", price: "", stock: "", cost: "" }]; })} className="btn btn-outline btn-sm">
            <Plus aria-hidden size={16} /> Add pack size
          </button>
        </div>
      </section>

      <section className="grid gap-5 rounded-2xl bg-paper p-6">
        <h2 className="t-h3">Tax (GST)</h2>
        <p className="hint">Used on invoices once GST is switched on in Billing &amp; GST. Leave both blank to use the shop’s defaults. Please confirm the right HSN code and rate with your accountant.</p>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="hsn" className="label">HSN code</label>
            <input id="hsn" name="hsn" defaultValue={p?.hsn ?? ""} inputMode="numeric" maxLength={8} placeholder="shop default" className="field" {...inv("hsn")} />
            {err("hsn")}
          </div>
          <div>
            <label htmlFor="gstRate" className="label">GST rate (%)</label>
            <input id="gstRate" name="gstRate" defaultValue={p?.gstRateBp != null ? String(p.gstRateBp / 100) : ""} inputMode="decimal" placeholder="shop default" className="field" {...inv("gstRateBp")} />
            {err("gstRateBp")}
          </div>
        </div>
      </section>

      <section className="grid gap-5 rounded-2xl bg-paper p-6">
        <h2 className="t-h3">Pictures</h2>
        <ImageUploader
          name="images"
          initial={p?.images.filter((i) => !i.src.endsWith("placeholder-tea.svg")) ?? []}
          help="The first picture is the main one shown in the store. Add more angles, the back of the pack or a cup of tea. Each picture is compressed automatically."
        />
        {err("images")}
      </section>

      <section className="grid gap-5 rounded-2xl bg-paper p-6">
        <h2 className="t-h3">Google search result <span className="text-base font-normal text-muted">(optional)</span></h2>
        <p className="hint">Leave these blank and the product name and summary are used. Fill them in to control exactly what shows in Google.</p>
        <div>
          <label htmlFor="seoTitle" className="label">Search title</label>
          <input id="seoTitle" name="seoTitle" defaultValue={p?.seoTitle} maxLength={70} className="field" {...inv("seoTitle")} />
          <p className="hint mt-1">Up to about 60 characters.</p>
          {err("seoTitle")}
        </div>
        <div>
          <label htmlFor="seoDescription" className="label">Search description</label>
          <textarea id="seoDescription" name="seoDescription" defaultValue={p?.seoDescription} maxLength={170} className="field" style={{ minHeight: "5rem" }} {...inv("seoDescription")} />
          <p className="hint mt-1">Up to about 155 characters. Say what the tea is and why someone would want it.</p>
          {err("seoDescription")}
        </div>
      </section>

      <section className="grid gap-4 rounded-2xl bg-paper p-6">
        <h2 className="t-h3">Visibility</h2>
        {[
          ["published", "Show on the website", p?.published ?? true],
          ["available", "Available to order", p?.available ?? true],
          ["bestSeller", "Best seller", p?.bestSeller ?? false],
          ["recommended", "Recommended", p?.recommended ?? false],
        ].map(([name, label, on]) => (
          <label key={name as string} className="flex items-center gap-3">
            <input type="checkbox" name={name as string} defaultChecked={on as boolean} className="size-4 accent-[var(--color-garden)]" />
            <span className="font-semibold">{label as string}</span>
          </label>
        ))}
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="sort" className="label">Display order</label>
            <input id="sort" name="sort" type="number" min={0} defaultValue={p?.sort ?? 100} className="field" />
            <p className="hint mt-1">Lower numbers appear first.</p>
          </div>
          <div>
            <label htmlFor="slug" className="label">Web address ending</label>
            <input id="slug" name="slug" defaultValue={p?.slug} placeholder="made from the name if blank" className="field" {...inv("slug")} />
            <p className="hint mt-1">Changing this changes the product’s link.</p>
            {err("slug")}
          </div>
        </div>
      </section>

      <div className="sticky bottom-0 -mx-5 flex items-center gap-4 border-t border-line bg-mist px-5 py-4 md:-mx-8 md:px-8">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending && <Loader2 aria-hidden size={18} className="animate-spin" />}
          {pending ? "Saving…" : p ? "Save changes" : "Create product"}
        </button>
        {p && <a href={`/store/${p.slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-garden underline underline-offset-4">View on website</a>}
      </div>
    </form>
  );
}
