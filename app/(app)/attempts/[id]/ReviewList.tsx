'use client';

import { useState } from 'react';
import { DifficultyBadge } from '@/components/ui';

type Row = {
  question_id: string; pos: number; section_name: string; topic: string | null; difficulty: string;
  question: string; options: string[]; selected_index: number | null; correct_index: number; is_correct: boolean; explanation: string | null;
};

export function ReviewList({ rows }: { rows: Row[] }) {
  const [filter, setFilter] = useState<'all' | 'wrong'>('wrong');
  const list = filter === 'all' ? rows : rows.filter((r) => !r.is_correct);
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button className={filter === 'wrong' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'} onClick={() => setFilter('wrong')}>Wrong or skipped ({rows.filter((r) => !r.is_correct).length})</button>
        <button className={filter === 'all' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'} onClick={() => setFilter('all')}>All ({rows.length})</button>
      </div>
      {list.length === 0 && <p className="text-sm text-emerald-700">Everything correct. Well done!</p>}
      {list.map((r) => (
        <div key={r.question_id} className={`rounded-lg border p-4 ${r.is_correct ? 'border-emerald-200' : 'border-red-200'}`}>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">Q{r.pos}</span>
            <span>{r.section_name}{r.topic ? ` · ${r.topic}` : ''}</span>
            <DifficultyBadge d={r.difficulty} />
            {r.selected_index == null && <span className="text-amber-700">Not answered</span>}
          </div>
          <p className="mb-3 whitespace-pre-wrap font-medium text-slate-900">{r.question}</p>
          <ul className="space-y-1">
            {r.options.map((o, i) => {
              const correct = i === r.correct_index;
              const chosen = i === r.selected_index;
              return (
                <li key={i} className={`rounded-md border px-3 py-2 text-sm whitespace-pre-wrap ${correct ? 'border-emerald-300 bg-emerald-50' : chosen ? 'border-red-300 bg-red-50' : 'border-slate-200'}`}>
                  <b className="mr-2">{'ABCDE'[i]}.</b>{o}
                  {correct && <span className="ml-2 text-xs font-semibold text-emerald-700">Correct answer</span>}
                  {chosen && !correct && <span className="ml-2 text-xs font-semibold text-red-700">Your answer</span>}
                </li>
              );
            })}
          </ul>
          {r.explanation && <p className="mt-3 rounded-md bg-slate-50 p-3 text-sm text-slate-700"><b>Why: </b>{r.explanation}</p>}
        </div>
      ))}
    </div>
  );
}
