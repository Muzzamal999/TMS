'use client';

import { useActionState } from 'react';
import { startTest } from '../../actions';

type S = { error?: string };

export function StartTestForms({ courseId, sections, mockHint }: {
  courseId: string; sections: { id: string; name: string; group: string }[]; mockHint?: string;
}) {
  const [practice, practiceAction, pPending] = useActionState<S, FormData>(startTest, {});
  const [mock, mockAction, mPending] = useActionState<S, FormData>(startTest, {});
  const groups = [...new Set(sections.map((s) => s.group))];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form action={practiceAction} className="card space-y-3">
        <h2 className="text-base font-semibold">Practice test</h2>
        <p className="text-sm text-slate-500">Pick a section and level. You see explanations after you submit.</p>
        <input type="hidden" name="course_id" value={courseId} />
        <input type="hidden" name="mode" value="practice" />
        <div>
          <label className="label">Section</label>
          <select name="section_id" className="input">
            <option value="">All sections (mixed)</option>
            {groups.map((g) => (
              <optgroup key={g} label={g}>
                {sections.filter((s) => s.group === g).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Difficulty</label>
            <select name="difficulty" className="input" defaultValue="">
              <option value="">Mixed</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select>
          </div>
          <div>
            <label className="label">Questions</label>
            <select name="count" className="input" defaultValue="10">
              {[5, 10, 15, 20, 30, 50].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Question pool</label>
          <select name="source" className="input" defaultValue="all">
            <option value="all">All questions (unseen first)</option>
            <option value="unseen">Only questions I haven&apos;t seen</option>
            <option value="mistakes">Retry my mistakes</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="timed" /> Timed (1.5 minutes per question)</label>
        <button className="btn-primary" disabled={pPending}>{pPending ? 'Preparing…' : 'Start practice'}</button>
        {practice.error && <p className="text-sm text-red-600">{practice.error}</p>}
      </form>
      <form action={mockAction} className="card space-y-3 border-brand-100 bg-brand-50/40">
        <h2 className="text-base font-semibold">Full mock test</h2>
        <p className="text-sm text-slate-600">An exam-style paper weighted like the real NSCT Part A: about 65 MCQs across all sections, mixed difficulty, 2 hour timer, no negative marking.</p>
        {mockHint && <p className="text-xs text-slate-500">{mockHint}</p>}
        <input type="hidden" name="course_id" value={courseId} />
        <input type="hidden" name="mode" value="mock" />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Paper length</label>
            <select name="count" className="input" defaultValue="60">
              <option value="20">Short (~20 questions)</option>
              <option value="40">Medium (~40 questions)</option>
              <option value="60">Full (~65 questions)</option>
            </select>
          </div>
          <div>
            <label className="label">Time limit</label>
            <select name="time_limit" className="input" defaultValue="120">
              <option value="40">40 minutes</option><option value="80">80 minutes</option><option value="120">120 minutes</option>
            </select>
          </div>
        </div>
        <button className="btn-primary" disabled={mPending}>{mPending ? 'Preparing…' : 'Start mock test'}</button>
        {mock.error && <p className="text-sm text-red-600">{mock.error}</p>}
      </form>
    </div>
  );
}
