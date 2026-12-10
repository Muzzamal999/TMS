'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { BulkImport } from '@/components/BulkImport';
import { assignCourseToAll, exportQuestions, importQuestions, importResources, setCourseDepartment, updateCourse } from '@/app/actions/admin';
import { downloadXlsx } from '@/lib/spreadsheet';

const Q_TEMPLATE = [
  { section: 'Programming Fundamentals', topic: 'Loops', difficulty: 'easy', question: 'How many times does for(i=0;i<5;i++) run?', option_a: '4', option_b: '5', option_c: '6', option_d: 'Infinite', answer: 'B', explanation: 'i takes the values 0 to 4, which is five iterations.' },
  { section: 'Database Systems', topic: 'Normalization', difficulty: 'medium', question: 'Which normal form removes transitive dependencies?', option_a: '1NF', option_b: '2NF', option_c: '3NF', option_d: '4NF', answer: 'C', explanation: '3NF requires no non-key attribute to depend on another non-key attribute.' },
];
const R_TEMPLATE = [
  { title: 'Big-O cheat sheet', type: 'link', url: 'https://example.com/big-o', section: 'Analysis of Algorithms', content: 'Quick reference of complexities' },
  { title: 'OS scheduling lecture', type: 'video', url: 'https://youtube.com/watch?v=...', section: 'Operating Systems', content: '' },
  { title: 'Exam tips', type: 'note', url: '', section: '', content: 'Read all four options before answering...' },
];

export function QuestionImport({ courseId }: { courseId: string }) {
  return (
    <BulkImport
      title="Bulk upload MCQs"
      help={<>Columns: <code>section</code>, <code>topic</code>, <code>difficulty</code> (easy / medium / hard), <code>question</code>, <code>option_a</code> to <code>option_d</code>, <code>answer</code> (A, B, C or D), <code>explanation</code>. New section names are created automatically. Duplicate questions in the same section are skipped.</>}
      templateName="mcq-template.xlsx"
      template={Q_TEMPLATE}
      required={['section', 'question', 'option_a', 'option_b', 'answer']}
      chunkSize={300}
      action={(rows) => importQuestions(courseId, rows)}
    />
  );
}

export function ResourceImport({ courseId }: { courseId: string }) {
  return (
    <BulkImport
      title="Bulk upload resources"
      help={<>Columns: <code>title</code>, <code>type</code> (link / video / pdf / note), <code>url</code>, <code>section</code> (optional, must match a section name), <code>content</code> (text for notes, or a description). Host PDFs and videos anywhere public (Google Drive, YouTube, Supabase Storage) and paste the link.</>}
      templateName="resources-template.xlsx"
      template={R_TEMPLATE}
      required={['title']}
      action={(rows) => importResources(courseId, rows)}
    />
  );
}

export function ExportQuestionsButton({ courseId, code }: { courseId: string; code: string }) {
  const [pending, start] = useTransition();
  return (
    <button className="btn-secondary btn-sm" disabled={pending}
      onClick={() => start(async () => { const rows = await exportQuestions(courseId); await downloadXlsx(`${code}-questions.xlsx`, rows, 'Questions'); })}>
      {pending ? 'Preparing…' : 'Export question bank (Excel)'}
    </button>
  );
}

export function PublishToggle({ courseId, published }: { courseId: string; published: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button className="btn-secondary btn-sm" disabled={pending}
      onClick={() => start(async () => { await updateCourse(courseId, { is_published: !published }); router.refresh(); })}>
      {published ? 'Hide from students' : 'Publish to students'}
    </button>
  );
}

export function DepartmentAssign({ courseId, departments }: { courseId: string; departments: { id: string; label: string; assigned: boolean }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  if (!departments.length) return <p className="text-sm text-slate-500">No departments registered yet.</p>;
  return (
    <div className="space-y-3">
      <button className="btn-secondary btn-sm" disabled={pending}
        onClick={() => start(async () => { const r = await assignCourseToAll(courseId); setMsg(r.error ?? r.ok ?? null); router.refresh(); })}>
        Assign to all departments
      </button>
      {msg && <span className="ml-2 text-sm text-slate-600">{msg}</span>}
      <ul className="max-h-72 space-y-1 overflow-y-auto">
        {departments.map((d) => (
          <li key={d.id}>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={d.assigned} disabled={pending}
                onChange={(e) => start(async () => { await setCourseDepartment(courseId, d.id, e.target.checked); router.refresh(); })} />
              {d.label}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
