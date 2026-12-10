import { requirePermission } from "@/lib/auth";
import Image from "next/image";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { listMedia } from "@/lib/images";
import { formatDate } from "@/lib/format";
import { deleteMediaAction } from "../../actions";
import { MediaUpload } from "@/components/admin/MediaUpload";

export const metadata = { title: "Pictures" };

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default async function MediaPage() {
  await requirePermission("catalog");
  const files = await listMedia();
  const total = files.reduce((n, f) => n + f.bytes, 0);
  const unused = files.filter((f) => f.usedBy.length === 0);
  return (
    <div className="max-w-5xl">
      <h1 className="t-h2">Pictures</h1>
      <p className="mt-2 max-w-prose text-muted">
        Every picture you upload is shrunk automatically (resized, converted to WebP, camera data removed) so pages load fast on phones. {files.length} {files.length === 1 ? "picture" : "pictures"}, {kb(total)} in total.
      </p>
      <div className="mt-6"><MediaUpload /></div>

      {files.length === 0 ? (
        <p className="mt-10 text-muted">No uploaded pictures yet. Add pictures to a product from <Link href="/admin/products" className="font-semibold text-garden underline underline-offset-4">Products</Link>, or upload here.</p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {files.map((f) => (
            <li key={f.name} className="rounded-xl bg-paper p-3">
              <div className="relative aspect-square rounded-lg bg-mist"><Image src={f.src} alt="" fill sizes="240px" className="object-contain p-2" /></div>
              <p className="mt-2 text-sm font-semibold">{kb(f.bytes)}</p>
              <p className="text-xs text-muted">{formatDate(f.modified)}</p>
              <p className="mt-1 min-h-8 text-xs">{f.usedBy.length > 0 ? <>Used by {f.usedBy.join(", ")}</> : <span className="text-muted">Not used anywhere</span>}</p>
              {f.usedBy.length === 0 && (
                <form action={deleteMediaAction} className="mt-2">
                  <input type="hidden" name="name" value={f.name} />
                  <button className="btn btn-outline btn-sm w-full !min-h-9"><Trash2 aria-hidden size={14} /> Delete</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      {unused.length > 0 && <p className="hint mt-4">{unused.length} unused {unused.length === 1 ? "picture" : "pictures"} can be deleted to free space.</p>}
    </div>
  );
}
