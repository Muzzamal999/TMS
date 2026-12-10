'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { gradeSubmission } from '@/app/actions/prompts';
import { PROMPT_LEVELS, PROMPT_RUBRIC, band, marksFrom } from '@/data/nsct/prompt-tasks';

export function GradeForm({ id, initial, feedback: initialFeedback }: { id: string; initial: Record<string, number> | null; feedback: string }) {
  const router = useRouter();
  const [levels, setLevels] = useState<Record<string, number>>(initial ?? {});
  const [feedback, setFeedback] = useState(initialFeedback);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const marks = marksFrom(PROMPT_RUBRIC.every((c) => levels[c.key] != null) ? levels : null);
  return (
    <div className="space-y-3">
      {PROMPT_RUBRIC.map((c, i) => (
        <div key={c.key}>
          <div className="text-xs font-medium text-slate-600">C{i + 1}. {c.name} ({c.weight})</div>
          <div className="mt-1 grid grid-cols-5 gap-1">
            {PROMPT_LEVELS.map((l, n) => (
              <button key={n} type="button" title={l}
                className={`rounded border px-1 py-1 text-xs ${levels[c.key] === n ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-200 hover:border-slate-400'}`}
                onClick={() => setLevels({ ...levels, [c.key]: n })}>{n}</button>
            ))}
          </div>
        </div>
      ))}
      <textarea className="input" rows={4} placeholder="Feedback for the student (optional)" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
      <div className="text-sm">{marks != null ? <>Total: <b>{marks}/100</b> · {band(marks)}</> : <span className="text-slate-500">Choose a level for every criterion.</span>}</div>
      <button className="btn-primary" disabled={pending || marks == null}
        onClick={() => start(async () => {
          const r = await gradeSubmission(id, levels, feedback);
          setMsg(r.error ?? `Saved: ${r.marks}/100`);
          if (!r.error) router.refresh();
        })}>{pending ? 'Saving…' : 'Save grade'}</button>
      {msg && <p className="text-sm text-slate-600">{msg}</p>}
    </div>
  );
}
