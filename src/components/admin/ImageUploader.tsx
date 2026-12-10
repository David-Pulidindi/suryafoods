"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Loader2, Star, Trash2, UploadCloud } from "lucide-react";
import type { ProductImage } from "@/lib/types";

interface Item extends ProductImage {
  key: string;
  note?: string;
}

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/**
 * Multi-image uploader. Every file is compressed on the server as it arrives (resized, converted to WebP,
 * metadata removed) and the saving is shown. The list posts as one JSON field named `name`.
 */
export function ImageUploader({
  name,
  initial,
  max = 8,
  withAlt = true,
  label = "Pictures",
  help,
}: {
  name: string;
  initial: ProductImage[];
  max?: number;
  withAlt?: boolean;
  label?: string;
  help?: string;
}) {
  const uid = useId();
  const [items, setItems] = useState<Item[]>(() => initial.map((i, n) => ({ ...i, key: `i${n}` })));
  const [busy, setBusy] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  const counter = useRef(initial.length);
  const input = useRef<HTMLInputElement>(null);

  async function upload(files: File[]) {
    const room = max - items.length;
    const list = files.slice(0, Math.max(room, 0));
    const errs: string[] = files.length > list.length ? [`You can add up to ${max} pictures. ${files.length - list.length} not added.`] : [];
    setBusy((b) => b + list.length);
    const done: Item[] = [];
    await Promise.all(
      list.map(async (f) => {
        try {
          const fd = new FormData();
          fd.set("file", f);
          const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error ?? "Upload failed.");
          const saved = Math.max(0, Math.round((1 - data.bytesAfter / data.bytesBefore) * 100));
          done.push({
            key: `n${counter.current++}`,
            src: data.src,
            alt: "",
            note: `${kb(data.bytesBefore)} → ${kb(data.bytesAfter)}${saved > 0 ? ` (${saved}% smaller)` : ""}`,
          });
        } catch (e) {
          errs.push(`${f.name}: ${e instanceof Error ? e.message : "Upload failed."}`);
        }
      }),
    );
    setBusy((b) => b - list.length);
    setItems((cur) => [...cur, ...done].slice(0, max));
    setErrors(errs);
  }

  const move = (i: number, d: number) =>
    setItems((cur) => {
      const j = i + d;
      if (j < 0 || j >= cur.length) return cur;
      const c = [...cur];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  return (
    <div>
      <input type="hidden" name={name} value={JSON.stringify(items.map(({ src, alt }) => ({ src, alt })))} />
      <p className="label">{label}</p>
      {help && <p className="hint mb-3">{help}</p>}

      {items.length > 0 && (
        <ul className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it, i) => (
            <li key={it.key} className="rounded-xl border border-line bg-paper p-3">
              <div className="relative aspect-square rounded-lg bg-mist">
                <Image src={it.src} alt="" fill sizes="220px" className="object-contain p-2" />
                {i === 0 && max > 1 && (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-sun px-2 py-0.5 text-xs font-bold text-ink">
                    <Star aria-hidden size={12} /> Main
                  </span>
                )}
              </div>
              {it.note && <p className="mt-2 text-xs font-semibold text-garden">{it.note}</p>}
              {withAlt && (
                <div className="mt-2">
                  <label htmlFor={`${uid}-alt-${it.key}`} className="sr-only">Describe picture {i + 1}</label>
                  <input
                    id={`${uid}-alt-${it.key}`}
                    value={it.alt}
                    onChange={(e) => setItems((cur) => cur.map((x) => (x.key === it.key ? { ...x, alt: e.target.value } : x)))}
                    placeholder="Describe the picture"
                    maxLength={200}
                    className="field !min-h-9 !py-1.5 text-sm"
                  />
                </div>
              )}
              <div className="mt-2 flex items-center gap-1">
                {max > 1 && (
                  <>
                    <button type="button" className="btn btn-outline btn-sm !min-h-9 !px-2" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move picture ${i + 1} earlier`}><ArrowLeft aria-hidden size={16} /></button>
                    <button type="button" className="btn btn-outline btn-sm !min-h-9 !px-2" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move picture ${i + 1} later`}><ArrowRight aria-hidden size={16} /></button>
                  </>
                )}
                <button type="button" className="btn btn-outline btn-sm ml-auto !min-h-9" onClick={() => setItems((cur) => cur.filter((x) => x.key !== it.key))} aria-label={`Remove picture ${i + 1}`}>
                  <Trash2 aria-hidden size={16} /> Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {items.length < max && (
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); void upload([...e.dataTransfer.files]); }}
          className={`grid place-items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${drag ? "border-garden bg-leaf-tint" : "border-line bg-paper"}`}
        >
          {busy > 0 ? (
            <p role="status" className="flex items-center gap-2 font-semibold"><Loader2 aria-hidden className="animate-spin" size={18} /> Compressing {busy} {busy === 1 ? "picture" : "pictures"}…</p>
          ) : (
            <>
              <UploadCloud aria-hidden size={26} className="text-garden" />
              <p className="font-semibold">Drop pictures here, or</p>
              <button type="button" className="btn btn-dark btn-sm" onClick={() => input.current?.click()}>Choose pictures</button>
              <p className="hint">JPG, PNG, WebP or AVIF, up to 15 MB each. They are shrunk automatically with no visible loss of quality.</p>
            </>
          )}
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple={max > 1}
            className="sr-only"
            aria-label="Choose pictures to upload"
            tabIndex={-1}
            onChange={(e) => { void upload([...(e.target.files ?? [])]); e.target.value = ""; }}
          />
        </div>
      )}
      {errors.length > 0 && (
        <ul role="alert" className="mt-3 space-y-1">
          {errors.map((m) => <li key={m} className="error-text">{m}</li>)}
        </ul>
      )}
    </div>
  );
}
