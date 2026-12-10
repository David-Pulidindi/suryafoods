"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Loader2, Trash2, TriangleAlert } from "lucide-react";
import type { ActionState } from "@/app/admin/actions";
import { useFormAction } from "../useFormAction";

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * A delete button that opens a confirmation box. The person must type `phrase` (a customer's name,
 * an order number, or DELETE) before the red button works. The server checks it again.
 */
export function ConfirmDelete({
  action,
  id,
  phrase,
  title,
  buttonLabel,
  confirmLabel,
  children,
  small,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  id: string;
  phrase: string;
  title: string;
  buttonLabel: string;
  confirmLabel: string;
  children: React.ReactNode;
  small?: boolean;
}) {
  const uid = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const { state, onSubmit, pending } = useFormAction(action);
  const match = norm(typed) === norm(phrase) && typed.trim() !== "";

  useEffect(() => {
    if (state.ok) dialog.current?.close();
  }, [state.ok]);

  return (
    <>
      <button type="button" onClick={() => { setTyped(""); dialog.current?.showModal(); }} className={`btn btn-outline ${small ? "btn-sm" : ""} !border-chai !text-chai-deep hover:!bg-chai hover:!text-white`}>
        <Trash2 aria-hidden size={16} /> {buttonLabel}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${uid}-t`}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border-0 bg-paper p-0 text-ink shadow-2xl backdrop:bg-ink/60"
        onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}
      >
        <form onSubmit={onSubmit} className="grid gap-4 p-6">
          <input type="hidden" name="id" value={id} />
          <div className="flex items-start gap-3">
            <TriangleAlert aria-hidden className="mt-1 shrink-0 text-chai" size={22} />
            <div>
              <h2 id={`${uid}-t`} className="t-h3">{title}</h2>
              <div className="mt-2 text-sm text-muted">{children}</div>
            </div>
          </div>
          <div>
            <label htmlFor={`${uid}-c`} className="label">
              Type <strong className="select-all rounded bg-mist px-1.5 py-0.5 font-bold">{phrase}</strong> to confirm
            </label>
            <input id={`${uid}-c`} name="confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} className="field" />
          </div>
          {state.error && <p role="alert" className="error-text">{state.error}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" className="btn btn-outline" onClick={() => dialog.current?.close()}>Cancel</button>
            <button type="submit" disabled={!match || pending} className="btn !bg-chai text-white hover:!bg-chai-deep">
              {pending ? <Loader2 aria-hidden size={16} className="animate-spin" /> : <Trash2 aria-hidden size={16} />} {confirmLabel}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
