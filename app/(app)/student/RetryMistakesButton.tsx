'use client';

import { useActionState } from 'react';
import { startTest } from './actions';

/** One-click practice set built from the questions the student last got wrong or skipped. */
export function RetryMistakesButton({ courseId, label = 'Retry my mistakes', count = 20, className = 'btn-secondary' }: {
  courseId: string; label?: string; count?: number; className?: string;
}) {
  const [state, action, pending] = useActionState<{ error?: string }, FormData>(startTest, {});
  return (
    <form action={action} className="inline-flex flex-col gap-1">
      <input type="hidden" name="course_id" value={courseId} />
      <input type="hidden" name="mode" value="practice" />
      <input type="hidden" name="source" value="mistakes" />
      <input type="hidden" name="count" value={count} />
      <button className={className} disabled={pending}>{pending ? 'Preparing…' : `↻ ${label}`}</button>
      {state.error && <span className="max-w-sm text-xs text-slate-600">{state.error}</span>}
    </form>
  );
}
