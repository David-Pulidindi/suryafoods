"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { loginAction, secondStepAction, type ActionState } from "@/app/admin/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(loginAction, {});
  return (
    <form action={action} className="mt-5 grid gap-4">
      <div>
        <label htmlFor="username" className="label">Sign-in name <span className="hint font-normal">(owner: leave blank)</span></label>
        <input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={40} className="field" />
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus className="field" aria-invalid={state.error ? true : undefined} aria-describedby={state.error ? "login-error" : undefined} />
        {state.error && <p id="login-error" role="alert" className="error-text">{state.error}</p>}
      </div>
      <button type="submit" className="btn btn-dark" disabled={pending}>
        {pending && <Loader2 aria-hidden size={18} className="animate-spin" />}
        Sign in
      </button>
    </form>
  );
}

/** Step 2: the 6-digit code from the authenticator app, or one recovery code. */
export function SecondStepForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(secondStepAction, {});
  const expired = !!state.fieldErrors?.restart;
  return (
    <form action={action} className="mt-5 grid gap-4">
      <p className="text-muted">Open your authenticator app and type the 6-digit code for Surya Foods. Lost your phone? Use one of your recovery codes instead.</p>
      <div>
        <label htmlFor="code" className="label">Code</label>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" required autoFocus maxLength={20} className="field tracking-widest" aria-invalid={state.error ? true : undefined} aria-describedby={state.error ? "code-error" : undefined} />
        {state.error && <p id="code-error" role="alert" className="error-text">{state.error}</p>}
      </div>
      <button type="submit" className="btn btn-dark" disabled={pending}>
        {pending && <Loader2 aria-hidden size={18} className="animate-spin" />}
        Verify and sign in
      </button>
      <a href="/admin/login" className={`text-sm font-semibold text-garden underline underline-offset-4 ${expired ? "text-base" : ""}`}>Start again</a>
    </form>
  );
}
