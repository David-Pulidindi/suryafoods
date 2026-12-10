"use client";

import { useFormAction } from "./useFormAction";
import { Loader2 } from "lucide-react";
import { trackOrderAction, type TrackState } from "@/app/(site)/track/actions";

export function TrackForm() {
  const { state, onSubmit, pending } = useFormAction(trackOrderAction);
  const fe = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 grid max-w-md gap-5">
      {state.error && <p role="alert" className="rounded-xl border-2 border-chai bg-chai-tint p-4 font-semibold text-chai-deep">{state.error}</p>}
      <div>
        <label htmlFor="order" className="label">Order number</label>
        <input id="order" name="order" required placeholder="SF-1001" autoCapitalize="characters" className="field" aria-invalid={fe.order ? true : undefined} aria-describedby={fe.order ? "e-order" : undefined} />
        {fe.order && <p id="e-order" className="error-text">{fe.order}</p>}
      </div>
      <div>
        <label htmlFor="phone" className="label">Mobile number used for the order</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" required placeholder="10-digit number" className="field" aria-invalid={fe.phone ? true : undefined} aria-describedby={fe.phone ? "e-phone" : undefined} />
        {fe.phone && <p id="e-phone" className="error-text">{fe.phone}</p>}
      </div>
      <button className="btn btn-primary" disabled={pending}>
        {pending && <Loader2 aria-hidden size={18} className="animate-spin" />}
        {pending ? "Looking…" : "Track order"}
      </button>
    </form>
  );
}
