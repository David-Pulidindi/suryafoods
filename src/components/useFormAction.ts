"use client";

import { useActionState, useTransition, type FormEvent } from "react";

/**
 * Like useActionState, but the form keeps what the person typed when the server reports a problem.
 * (React normally clears an uncontrolled form after a server action; calling the action ourselves avoids that.)
 */
export interface FormState {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** One-time data to show once, such as recovery codes. */
  codes?: string[];
}

export function useFormAction(action: (prev: FormState, fd: FormData) => Promise<FormState>, initial: FormState = {}) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, initial);
  const [, start] = useTransition();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(() => run(fd));
  };
  return { state, onSubmit, pending };
}
