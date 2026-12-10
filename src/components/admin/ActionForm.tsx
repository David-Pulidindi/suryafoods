"use client";

import { useFormAction } from "../useFormAction";
import { Loader2 } from "lucide-react";
import type { ActionState } from "@/app/admin/actions";

/**
 * A form wired to a server action: shows saving state, success and error messages,
 * and a sticky save bar. Works with any admin action that returns an ActionState.
 */
export function ActionForm({
  action,
  children,
  submitLabel = "Save changes",
  sticky = true,
  className = "grid gap-8",
  extra,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  submitLabel?: string;
  sticky?: boolean;
  className?: string;
  extra?: React.ReactNode;
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  const fe = Object.values(state.fieldErrors ?? {});
  return (
    <form onSubmit={onSubmit} className={className}>
      {state.ok && !state.error && (
        <p role="status" className="rounded-xl border-2 border-garden bg-leaf-tint p-4 font-semibold">{state.message ?? "Saved."}</p>
      )}
      {state.error && (
        <div role="alert" className="rounded-xl border-2 border-chai bg-chai-tint p-4 text-chai-deep">
          <p className="font-semibold">{state.error}</p>
          {fe.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-sm">
              {fe.map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}
        </div>
      )}
      {children}
      <div className={`${sticky ? "sticky bottom-0 z-10 -mx-5 border-t border-line bg-mist/95 px-5 py-4 backdrop-blur md:-mx-8 md:px-8" : ""} flex flex-wrap items-center gap-4`}>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending && <Loader2 aria-hidden size={18} className="animate-spin" />}
          {pending ? "Saving…" : submitLabel}
        </button>
        {extra}
      </div>
    </form>
  );
}

/** Small inline form for one-click admin actions (status changes, mark sent, ...). */
export function Card({ title, children, id, className = "" }: { title?: string; children: React.ReactNode; id?: string; className?: string }) {
  return (
    <section aria-labelledby={id ? `${id}-h` : undefined} className={`min-w-0 rounded-2xl bg-paper p-5 md:p-6 ${className}`}>
      {title && <h2 id={id ? `${id}-h` : undefined} className="t-h3 mb-4">{title}</h2>}
      {children}
    </section>
  );
}
