"use client";

import { Trash2 } from "lucide-react";
import { deleteProductAction } from "@/app/admin/actions";

export function DeleteProductButton({ id, name }: { id: string; name: string }) {
  return (
    <form
      action={deleteProductAction}
      onSubmit={(e) => {
        if (!window.confirm(`Delete “${name}” permanently?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className="btn btn-outline btn-sm mt-4 !border-chai !text-chai-deep hover:!bg-chai hover:!text-white">
        <Trash2 aria-hidden size={16} /> Delete product
      </button>
    </form>
  );
}
