'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { DifficultyBadge } from '@/components/ui';
import { ConfirmButton } from '@/components/forms/ConfirmButton';
import { deleteQuestion, updateQuestion } from '@/app/actions/admin';

type Q = { id: string; topic: string | null; difficulty: string; question: string; options: string[]; correct_index: number; explanation: string | null };

export function QuestionCard({ q, n, sectionName, courseId, usage }: { q: Q; n: number; sectionName: string; courseId: string; usage?: { a: number; c: number } }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState({ ...q, topic: q.topic ?? '', explanation: q.explanation ?? '' });
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  if (editing) {
    return (
      <div className="card space-y-3">
        <textarea className="input font-medium" rows={4} value={v.question} onChange={(e) => setV({ ...v, question: e.target.value })} />
        {v.options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <input type="radio" name={`c-${q.id}`} checked={v.correct_index === i} onChange={() => setV({ ...v, correct_index: i })} title="Correct answer" />
            <b className="w-4">{'ABCDE'[i]}</b>
            <input className="input" value={o} onChange={(e) => setV({ ...v, options: v.options.map((x, j) => (j === i ? e.target.value : x)) })} />
          </div>
        ))}
        <div className="grid gap-3 md:grid-cols-2">
          <input className="input" placeholder="Topic" value={v.topic} onChange={(e) => setV({ ...v, topic: e.target.value })} />
          <select className="input" value={v.difficulty} onChange={(e) => setV({ ...v, difficulty: e.target.value })}>
            <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select>
        </div>
        <textarea className="input" rows={2} placeholder="Explanation" value={v.explanation} onChange={(e) => setV({ ...v, explanation: e.target.value })} />
        <div className="flex gap-2">
          <button className="btn-primary btn-sm" disabled={pending} onClick={() => start(async () => {
            const r = await updateQuestion(q.id, courseId, v);
            if (r.error) setErr(r.error); else { setEditing(false); router.refresh(); }
          })}>Save</button>
          <button className="btn-secondary btn-sm" onClick={() => setEditing(false)}>Cancel</button>
          {err && <span className="text-sm text-red-600">{err}</span>}
        </div>
      </div>
    );
  }
  return (
    <div className="card">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span><b className="text-slate-700">#{n}</b> · {sectionName}{q.topic ? ` · ${q.topic}` : ''} <DifficultyBadge d={q.difficulty} />
          {usage && usage.a > 0 && <span className="ml-2">answered {usage.a}× · {Math.round((100 * usage.c) / usage.a)}% correct</span>}</span>
        <span className="flex gap-1">
          <button className="btn-secondary btn-sm" onClick={() => setEditing(true)}>Edit</button>
          <ConfirmButton onConfirm={() => deleteQuestion(q.id, courseId)} />
        </span>
      </div>
      <p className="mb-2 whitespace-pre-wrap font-medium">{q.question}</p>
      <ol className="space-y-1 text-sm">
        {q.options.map((o, i) => (
          <li key={i} className={`whitespace-pre-wrap rounded px-2 py-1 ${i === q.correct_index ? 'bg-emerald-50 font-medium text-emerald-800' : ''}`}><b>{'ABCDE'[i]}.</b> {o}</li>
        ))}
      </ol>
      {q.explanation && <p className="mt-2 text-sm text-slate-600"><b>Explanation:</b> {q.explanation}</p>}
    </div>
  );
}
