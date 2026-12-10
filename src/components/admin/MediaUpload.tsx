"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UploadCloud } from "lucide-react";

export function MediaUpload() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function go(files: File[]) {
    if (files.length === 0) return;
    setBusy(true);
    setMsg("");
    let before = 0;
    let after = 0;
    const errs: string[] = [];
    for (const f of files) {
      const fd = new FormData();
      fd.set("file", f);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd }).catch(() => null);
      const data = await res?.json().catch(() => ({}));
      if (res?.ok) { before += data.bytesBefore; after += data.bytesAfter; } else errs.push(`${f.name}: ${data?.error ?? "Upload failed."}`);
    }
    setBusy(false);
    const kb = (n: number) => `${Math.round(n / 1024)} KB`;
    setMsg([after > 0 ? `Added. ${kb(before)} became ${kb(after)}.` : "", ...errs].filter(Boolean).join(" "));
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl border-2 border-dashed border-line bg-paper p-5">
      <button type="button" className="btn btn-dark btn-sm" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 aria-hidden size={16} className="animate-spin" /> : <UploadCloud aria-hidden size={16} />} Upload pictures
      </button>
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" aria-label="Choose pictures" tabIndex={-1} onChange={(e) => { void go([...(e.target.files ?? [])]); e.target.value = ""; }} />
      <p role="status" className="text-sm text-muted">{msg || "JPG, PNG, WebP or AVIF, up to 15 MB each."}</p>
    </div>
  );
}
