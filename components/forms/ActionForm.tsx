'use client';

import { useActionState, useEffect, useRef } from 'react';

type S = { ok?: string; error?: string };

/** Small wrapper: a form bound to a server action that returns {ok|error}. Resets on success. */
export function ActionForm({ action, children, className = '', submitLabel = 'Save' }: {
  action: (prev: S, form: FormData) => Promise<S>;
  children: React.ReactNode;
  className?: string;
  submitLabel?: string;
}) {
  const [state, formAction, pending] = useActionState<S, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>{pending ? 'Saving…' : submitLabel}</button>
        {state.ok && <span className="animate-fade-in-up text-sm text-emerald-700">{state.ok}</span>}
        {state.error && <span className="animate-fade-in-up text-sm text-red-600">{state.error}</span>}
      </div>
    </form>
  );
}
