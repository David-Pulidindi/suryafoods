"use client";

import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useFormAction } from "../useFormAction";
import { confirmTwoStepAction } from "@/app/admin/security-actions";

/** Last step of turning on 2-step sign-in: confirm a code, then show the recovery codes once. */
export function TwoStepConfirm() {
  const { state, onSubmit, pending } = useFormAction(confirmTwoStepAction);
  const router = useRouter();
  if (state.ok && state.codes) {
    return (
      <div role="status" className="grid gap-4">
        <p className="rounded-xl border-2 border-garden bg-leaf-tint p-4 font-semibold">{state.message}</p>
        <ul className="grid grid-cols-2 gap-2 rounded-xl bg-mist p-4 font-mono text-base sm:grid-cols-3" aria-label="Recovery codes">
          {state.codes.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <p className="text-sm text-muted">Each code works once if you lose your phone. Write them down or put them in a password manager. We can’t show them again.</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => navigator.clipboard?.writeText(state.codes!.join("\n"))}>Copy codes</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => router.refresh()}>I’ve saved them</button>
        </div>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      {state.error && <p role="alert" className="rounded-xl border-2 border-chai bg-chai-tint p-3 font-semibold text-chai-deep">{state.error}</p>}
      <div>
        <label htmlFor="tcode" className="label">6-digit code from the app</label>
        <input id="tcode" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required className="field max-w-48 tracking-widest" />
      </div>
      <div><button className="btn btn-primary btn-sm" disabled={pending}>{pending && <Loader2 aria-hidden size={16} className="animate-spin" />} Turn on 2-step sign-in</button></div>
    </form>
  );
}
