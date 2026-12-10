'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { DifficultyBadge } from '@/components/ui';

export type TestQuestion = {
  question_id: string; pos: number; section_name: string; topic: string | null; difficulty: string;
  question: string; options: string[]; selected_index: number | null;
};

function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h ? `${h}:` : ''}${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function TestRunner({ attemptId, title, questions, deadline }: {
  attemptId: string; title: string; questions: TestQuestion[]; deadline: number | null;
}) {
  const router = useRouter();
  const supabase = useRef(createClient()).current;
  const [answers, setAnswers] = useState<Record<string, number>>(() =>
    Object.fromEntries(questions.filter((q) => q.selected_index != null).map((q) => [q.question_id, q.selected_index!])));
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [i, setI] = useState(() => Math.max(0, questions.findIndex((q) => q.selected_index == null)));
  const [now, setNow] = useState(() => Date.now());
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitted = useRef(false);

  const submit = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true;
    setSubmitting(true);
    const { error } = await supabase.rpc('submit_attempt', { p_attempt: attemptId, p_answers: answers });
    if (error) { setError(error.message); setSubmitting(false); submitted.current = false; return; }
    router.replace(`/attempts/${attemptId}`);
    router.refresh();
  }, [answers, attemptId, router, supabase]);

  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [deadline]);

  const remaining = deadline ? deadline - now : null;
  useEffect(() => {
    if (remaining != null && remaining <= 0) submit();
  }, [remaining, submit]);

  // keyboard: 1-4 / A-D to answer, arrows to navigate
  const choose = useCallback((qid: string, idx: number) => {
    setAnswers((a) => ({ ...a, [qid]: idx }));
    supabase.rpc('save_answer', { p_attempt: attemptId, p_question: qid, p_selected: idx }).then(() => {});
  }, [attemptId, supabase]);

  const q = questions[i];
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!q || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      const idx = ['1', '2', '3', '4', '5'].indexOf(k) >= 0 ? Number(k) - 1 : ['a', 'b', 'c', 'd', 'e'].indexOf(k);
      if (idx >= 0 && idx < q.options.length) choose(q.question_id, idx);
      if (e.key === 'ArrowRight') setI((x) => Math.min(questions.length - 1, x + 1));
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1));
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [q, questions.length, choose]);

  if (!questions.length) return <p>No questions in this test.</p>;
  const answered = Object.keys(answers).length;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="sticky top-0 z-10 -mx-4 mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <div>
          <div className="font-semibold text-slate-900">{title}</div>
          <div className="text-xs text-slate-500">{answered} of {questions.length} answered</div>
        </div>
        <div className="flex items-center gap-3">
          {remaining != null && (
            <div className={`rounded-lg px-3 py-1.5 font-mono text-lg font-semibold ${remaining < 5 * 60_000 ? 'bg-red-100 text-red-700' : 'bg-white text-slate-800'}`}>
              ⏱ {fmt(remaining)}
            </div>
          )}
          <button className="btn-primary" onClick={() => setConfirming(true)} disabled={submitting}>Submit test</button>
        </div>
      </div>

      {confirming && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
          <p className="mb-3">
            Submit now? {questions.length - answered > 0 ? <b>{questions.length - answered} question(s) are unanswered.</b> : 'All questions are answered.'} You cannot change answers after submitting.
          </p>
          <div className="flex gap-2">
            <button className="btn-primary btn-sm" onClick={submit} disabled={submitting}>{submitting ? 'Submitting…' : 'Yes, submit'}</button>
            <button className="btn-secondary btn-sm" onClick={() => setConfirming(false)}>Keep working</button>
          </div>
        </div>
      )}
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_240px]">
        <div className="card">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">Question {i + 1} of {questions.length}</span>
            <span>· {q.section_name}</span>
            <DifficultyBadge d={q.difficulty} />
          </div>
          <p className="mb-5 whitespace-pre-wrap text-base font-medium leading-relaxed text-slate-900">{q.question}</p>
          <div className="space-y-2">
            {q.options.map((o, idx) => {
              const chosen = answers[q.question_id] === idx;
              return (
                <button
                  key={idx}
                  onClick={() => choose(q.question_id, idx)}
                  className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition ${chosen ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 hover:border-slate-400'}`}
                >
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${chosen ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-600'}`}>{'ABCDE'[idx]}</span>
                  <span className="whitespace-pre-wrap">{o}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
            <button className="btn-secondary" disabled={i === 0} onClick={() => setI(i - 1)}>← Previous</button>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={!!flags[q.question_id]} onChange={(e) => setFlags({ ...flags, [q.question_id]: e.target.checked })} /> Mark for review
            </label>
            {i < questions.length - 1
              ? <button className="btn-primary" onClick={() => setI(i + 1)}>Next →</button>
              : <button className="btn-primary" onClick={() => setConfirming(true)}>Finish</button>}
          </div>
          <p className="mt-4 text-xs text-slate-400">Tip: press A–D (or 1–4) to answer and the arrow keys to move. Answers are saved as you go.</p>
        </div>
        <div className="card h-fit">
          <div className="mb-2 text-xs font-semibold uppercase text-slate-500">Questions</div>
          <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-5">
            {questions.map((x, idx) => {
              const done = answers[x.question_id] != null;
              const flagged = flags[x.question_id];
              return (
                <button key={x.question_id} onClick={() => setI(idx)}
                  className={`h-8 rounded text-xs font-medium ${idx === i ? 'ring-2 ring-brand-500' : ''} ${flagged ? 'bg-amber-200 text-amber-900' : done ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-500">
            <div><span className="mr-1 inline-block h-3 w-3 rounded bg-brand-500 align-middle" /> Answered</div>
            <div><span className="mr-1 inline-block h-3 w-3 rounded bg-amber-200 align-middle" /> Marked for review</div>
            <div><span className="mr-1 inline-block h-3 w-3 rounded bg-slate-100 align-middle" /> Not answered</div>
          </div>
        </div>
      </div>
    </div>
  );
}
