'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { discardDraft, savePromptDraft, submitPrompt } from '@/app/actions/prompts';
import { PROMPT_LEVELS, PROMPT_RUBRIC, band, marksFrom } from '@/data/nsct/prompt-tasks';

function countWords(t: string) { return t.trim().split(/\s+/).filter(Boolean).length; }
function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function PromptEditor({ id, initialText, deadline }: { id: string; initialText: string; deadline: number }) {
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [now, setNow] = useState(() => Date.now());
  const [saved, setSaved] = useState<string>('Saved');
  const [self, setSelf] = useState<Record<string, number>>({});
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastSaved = useRef(initialText);
  const submitted = useRef(false);
  const words = countWords(text);
  const remaining = deadline - now;

  const submit = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true; setBusy(true);
    const complete = PROMPT_RUBRIC.every((c) => self[c.key] != null);
    const r = await submitPrompt(id, text, complete ? self : null);
    if (r.error) { setError(r.error); setBusy(false); submitted.current = false; return; }
    router.replace(`/prompt-submissions/${id}`);
    router.refresh();
  }, [id, text, self, router]);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (remaining <= 0) submit(); }, [remaining, submit]);
  // autosave every 10 seconds when the text changed
  useEffect(() => {
    const t = setInterval(async () => {
      if (submitted.current || text === lastSaved.current) return;
      setSaved('Saving…');
      const r = await savePromptDraft(id, text);
      if (!r.error) { lastSaved.current = text; setSaved('Saved'); } else setSaved('Not saved');
    }, 10_000);
    return () => clearInterval(t);
  }, [id, text]);

  const wordTone = words < 300 ? 'text-amber-700' : words > 600 ? 'text-red-700' : 'text-emerald-700';
  const selfMarks = marksFrom(PROMPT_RUBRIC.every((c) => self[c.key] != null) ? self : null);

  return (
    <div className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className={`rounded-lg px-3 py-1.5 font-mono text-lg font-semibold ${remaining < 5 * 60_000 ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-800'}`}>⏱ {fmt(remaining)}</div>
        <div className="text-sm"><b className={wordTone}>{words}</b> <span className="text-slate-500">words (target 300–600)</span> · <span className="text-xs text-slate-400">{saved}</span></div>
      </div>
      <textarea
        className="input min-h-[420px] font-mono text-sm leading-relaxed"
        value={text}
        onChange={(e) => { setText(e.target.value); setSaved('Unsaved changes'); }}
        placeholder={'Role: You are…\nContext: …\nTask: …\nConstraints: …\nSteps / design: …\nEvaluation: …\nTools and limitations: …\nOutput format: …'}
        disabled={busy}
      />
      <details className="rounded-lg border border-slate-200 p-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">Optional: assess yourself before submitting</summary>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {PROMPT_RUBRIC.map((c, i) => (
            <label key={c.key} className="text-sm">
              <span className="block text-xs text-slate-500">C{i + 1}. {c.name} ({c.weight})</span>
              <select className="input" value={self[c.key] ?? ''} onChange={(e) => setSelf({ ...self, [c.key]: Number(e.target.value) })}>
                <option value="" disabled>Choose a level</option>
                {PROMPT_LEVELS.map((l, n) => <option key={n} value={n}>{l}</option>)}
              </select>
            </label>
          ))}
        </div>
        {selfMarks != null && <p className="mt-2 text-sm">Your self-assessment: <b>{selfMarks}/100</b> · {band(selfMarks)}</p>}
      </details>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!confirming ? (
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy || words === 0} onClick={() => setConfirming(true)}>Submit prompt</button>
          <button className="btn-secondary" disabled={busy} onClick={async () => { await discardDraft(id); router.replace('/student/prompt-writing'); router.refresh(); }}>Discard draft</button>
        </div>
      ) : (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
          <p className="mb-2">Submit now? You have written {words} words{words < 300 ? ', which is below the 300-word target' : ''}. You cannot edit after submitting.</p>
          <div className="flex gap-2">
            <button className="btn-primary btn-sm" disabled={busy} onClick={submit}>{busy ? 'Submitting…' : 'Yes, submit'}</button>
            <button className="btn-secondary btn-sm" onClick={() => setConfirming(false)}>Keep writing</button>
          </div>
        </div>
      )}
    </div>
  );
}
