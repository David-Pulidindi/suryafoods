"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Search, X } from "lucide-react";

export function StoreControls({
  hasPrices,
  flavours,
  brands,
}: {
  hasPrices: boolean;
  flavours: { value: string; label: string }[];
  brands: string[];
}) {
  const FLAVOURS = [{ value: "", label: "All" }, ...flavours];
  const BRANDS = [{ value: "", label: "All brands" }, ...brands.map((b) => ({ value: b, label: b }))];
  const router = useRouter();
  const params = useSearchParams();
  const [, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flavour = params.get("flavour") ?? "";
  const brand = params.get("brand") ?? "";
  const sort = params.get("sort") ?? "";

  function push(next: Record<string, string>) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) (v ? sp.set(k, v) : sp.delete(k));
    startTransition(() => router.replace(`/store${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="grid gap-4 border-y border-line py-5 lg:grid-cols-[1fr_auto_auto_auto] lg:items-end">
      <div>
        <label htmlFor="store-search" className="label">
          Search teas
        </label>
        <div className="relative">
          <Search aria-hidden size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            id="store-search"
            type="search"
            value={q}
            placeholder="Try “cardamom” or “Assam”"
            className="field pl-10 pr-10"
            onChange={(e) => {
              setQ(e.target.value);
              clearTimeout(timer.current);
              timer.current = setTimeout(() => push({ q: e.target.value.trim() }), 250);
            }}
          />
          {q && (
            <button type="button" aria-label="Clear search" className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded text-muted hover:text-ink" onClick={() => { setQ(""); push({ q: "" }); }}>
              <X aria-hidden size={16} />
            </button>
          )}
        </div>
      </div>

      <div role="group" aria-label="Flavour">
        <span className="label">Flavour</span>
        <div className="flex gap-2">
          {FLAVOURS.map((f) => (
            <button key={f.value} type="button" aria-pressed={flavour === f.value} onClick={() => push({ flavour: f.value })} className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold transition-colors ${flavour === f.value ? "border-garden bg-garden text-white" : "border-line bg-paper hover:border-garden"}`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="store-brand" className="label">
          Brand
        </label>
        <select id="store-brand" className="field" value={brand} onChange={(e) => push({ brand: e.target.value })}>
          {BRANDS.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="store-sort" className="label">
          Sort by
        </label>
        <select id="store-sort" className="field" value={sort} onChange={(e) => push({ sort: e.target.value })}>
          <option value="">Featured</option>
          <option value="name">Name A–Z</option>
          {hasPrices && <option value="price-asc">Price: low to high</option>}
          {hasPrices && <option value="price-desc">Price: high to low</option>}
        </select>
      </div>
    </div>
  );
}
