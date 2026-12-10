'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { BulkImport } from '@/components/BulkImport';
import { ActionForm } from '@/components/forms/ActionForm';
import { ConfirmButton } from '@/components/forms/ConfirmButton';
import { COGNITIVE_LEVELS, COGNITIVE_LEVEL_LABEL } from '@/lib/types';
import { createTopic, createQuestion, updateQuestion, deleteQuestion, importQuestions } from '@/app/actions/teacher';

export function CreateTopicForm() {
  return (
    <ActionForm action={createTopic} className="space-y-3" submitLabel="Create topic">
      <div><label className="label">Topic name</label><input name="name" className="input" required placeholder="e.g. Normalization" /></div>
      <div><label className="label">Description (optional)</label><textarea name="description" rows={2} className="input" /></div>
    </ActionForm>
  );
}

const Q_TEMPLATE = [
  { topic: 'Normalization', difficulty: 'medium', cognitive_level: 'L2', question: 'Which normal form removes transitive dependencies?', option_a: '1NF', option_b: '2NF', option_c: '3NF', option_d: '4NF', answer: 'C', explanation: '3NF requires no non-key attribute to depend on another non-key attribute.' },
];

export function TeacherQuestionImport() {
  return (
    <BulkImport
      title="Bulk upload MCQs"
      help={<>Columns: <code>topic</code>, <code>difficulty</code> (easy / medium / hard), <code>cognitive_level</code> (L1–L6, or Remember/Understand/Apply/Analyze/Evaluate/Create), <code>question</code>, <code>option_a</code> to <code>option_d</code>, <code>answer</code> (A, B, C or D), <code>explanation</code>. New topic names are created automatically.</>}
      templateName="teacher-mcq-template.xlsx"
      template={Q_TEMPLATE}
      required={['topic', 'question', 'option_a', 'option_b', 'answer']}
      chunkSize={300}
      action={importQuestions}
    />
  );
}

type Q = {
  id: string; question: string; options: string[]; correct_index: number;
  difficulty: string; cognitive_level: string | null; explanation: string | null;
};

export function QuestionEditor({ topicId, q }: { topicId: string; q: Q }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({
    question: q.question, options: [...q.options], correct_index: q.correct_index,
    difficulty: q.difficulty, cognitive_level: q.cognitive_level ?? '', explanation: q.explanation ?? '',
  });
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  if (!open) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm">
        <span className="min-w-0 flex-1 truncate">{q.question}</span>
        <div className="flex shrink-0 items-center gap-2">
          <button className="btn-secondary btn-sm" onClick={() => setOpen(true)}>Edit</button>
          <ConfirmButton label="Delete" onConfirm={deleteQuestion.bind(null, q.id, topicId)} />
        </div>
      </div>
    );
  }

  return (
    <div className="card space-y-3">
      <div><label className="label">Question</label><textarea className="input" rows={2} value={v.question} onChange={(e) => setV({ ...v, question: e.target.value })} /></div>
      <div className="grid gap-2 md:grid-cols-2">
        {v.options.map((opt, i) => (
          <div key={i} className="flex items-center gap-2">
            <input type="radio" name={`correct-${q.id}`} checked={v.correct_index === i} onChange={() => setV({ ...v, correct_index: i })} />
            <input className="input" value={opt} onChange={(e) => { const options = [...v.options]; options[i] = e.target.value; setV({ ...v, options }); }} />
          </div>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="label">Difficulty</label>
          <select className="input" value={v.difficulty} onChange={(e) => setV({ ...v, difficulty: e.target.value })}>
            <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select>
        </div>
        <div>
          <label className="label">Cognitive level (Bloom&apos;s Taxonomy)</label>
          <select className="input" value={v.cognitive_level} onChange={(e) => setV({ ...v, cognitive_level: e.target.value })}>
            <option value="">–</option>
            {COGNITIVE_LEVELS.map((l) => <option key={l} value={l}>{l} · {COGNITIVE_LEVEL_LABEL[l]}</option>)}
          </select>
        </div>
      </div>
      <div><label className="label">Explanation</label><textarea className="input" rows={2} value={v.explanation} onChange={(e) => setV({ ...v, explanation: e.target.value })} /></div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending} onClick={() => start(async () => {
          const r = await updateQuestion(q.id, topicId, v);
          if (r.error) setMsg(r.error); else { setOpen(false); router.refresh(); }
        })}>{pending ? 'Saving…' : 'Save'}</button>
        <button className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
        {msg && <span className="text-sm text-red-600">{msg}</span>}
      </div>
    </div>
  );
}

export function NewQuestionForm({ topicId }: { topicId: string }) {
  const router = useRouter();
  const [v, setV] = useState({ question: '', options: ['', '', '', ''], correct_index: 0, difficulty: 'medium', cognitive_level: 'L2', explanation: '' });
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="card space-y-3">
      <h3 className="text-base font-semibold text-slate-900">Add a question</h3>
      <div><label className="label">Question</label><textarea className="input" rows={2} value={v.question} onChange={(e) => setV({ ...v, question: e.target.value })} /></div>
      <div className="grid gap-2 md:grid-cols-2">
        {v.options.map((opt, i) => (
          <div key={i} className="flex items-center gap-2">
            <input type="radio" name="new-correct" checked={v.correct_index === i} onChange={() => setV({ ...v, correct_index: i })} />
            <input className="input" placeholder={`Option ${'ABCD'[i]}`} value={opt} onChange={(e) => { const options = [...v.options]; options[i] = e.target.value; setV({ ...v, options }); }} />
          </div>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="label">Difficulty</label>
          <select className="input" value={v.difficulty} onChange={(e) => setV({ ...v, difficulty: e.target.value })}>
            <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select>
        </div>
        <div>
          <label className="label">Cognitive level (Bloom&apos;s Taxonomy)</label>
          <select className="input" value={v.cognitive_level} onChange={(e) => setV({ ...v, cognitive_level: e.target.value })}>
            {COGNITIVE_LEVELS.map((l) => <option key={l} value={l}>{l} · {COGNITIVE_LEVEL_LABEL[l]}</option>)}
          </select>
        </div>
      </div>
      <div><label className="label">Explanation (optional)</label><textarea className="input" rows={2} value={v.explanation} onChange={(e) => setV({ ...v, explanation: e.target.value })} /></div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending || !v.question || v.options.filter(Boolean).length < 2}
          onClick={() => start(async () => {
            const r = await createQuestion(topicId, { ...v, options: v.options.filter(Boolean) });
            if (r.error) setMsg(r.error); else { setV({ question: '', options: ['', '', '', ''], correct_index: 0, difficulty: 'medium', cognitive_level: 'L2', explanation: '' }); router.refresh(); }
          })}>{pending ? 'Adding…' : 'Add question'}</button>
        {msg && <span className="text-sm text-red-600">{msg}</span>}
      </div>
    </div>
  );
}
