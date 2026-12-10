import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { BackLink, Card, PageHeader, ProgressBar, ScoreBadge, pct } from '@/components/ui';
import { StartTestForms } from './StartTestForms';
import { Resources } from './Resources';
import { RetryMistakesButton } from '../../RetryMistakesButton';
import Link from 'next/link';

export default async function StudentCourse({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireRole('student');
  const db = await createClient();
  const { data: course } = await db.from('courses').select('id, code, title, description').eq('id', id).maybeSingle();
  if (!course) notFound();

  const [{ data: sections }, { data: qs }, { data: resources }, { data: stats }, { data: dept }] = await Promise.all([
    db.from('course_sections').select('id, name, part, program, description, sort_order').eq('course_id', id).order('sort_order'),
    db.from('v_question_counts').select('section_id, difficulty, questions').eq('course_id', id),
    db.from('resources').select('id, title, kind, url, content, section_id').eq('course_id', id).order('created_at'),
    db.from('v_section_stats').select('section_id, answered, correct').eq('student_id', me.id).eq('course_id', id),
    me.department_id ? db.from('departments').select('program').eq('id', me.department_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const program = (dept as { program: string | null } | null)?.program ?? null;

  const counts = new Map<string, { easy: number; medium: number; hard: number }>();
  for (const q of qs ?? []) {
    const c = counts.get(q.section_id) ?? { easy: 0, medium: 0, hard: 0 };
    c[q.difficulty as 'easy' | 'medium' | 'hard'] += q.questions; counts.set(q.section_id, c);
  }
  const acc = new Map<string, { a: number; c: number }>();
  for (const s of stats ?? []) {
    const e = acc.get(s.section_id) ?? { a: 0, c: 0 };
    e.a += s.answered; e.c += s.correct; acc.set(s.section_id, e);
  }
  const all = sections ?? [];
  // show the student's own programme's domain sections first; other programmes' sections stay available for practice
  const core = all.filter((s) => s.part !== 'domain');
  const mine = all.filter((s) => s.part === 'domain' && s.program === program);
  const others = all.filter((s) => s.part === 'domain' && s.program !== program);
  const hasDomain = all.some((s) => s.part === 'domain');

  const sectionCard = (s: (typeof all)[number]) => {
    const c = counts.get(s.id) ?? { easy: 0, medium: 0, hard: 0 };
    const a = acc.get(s.id);
    return (
      <div key={s.id} className="rounded-lg border border-slate-200 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="font-medium text-slate-900">{s.name}</div>
          <ScoreBadge score={a ? pct(a.c, a.a) : null} />
        </div>
        <div className="mt-1 text-xs text-slate-500">{c.easy} easy · {c.medium} medium · {c.hard} hard{a ? ` · ${a.a} answered` : ''}</div>
        <ProgressBar className="mt-2" value={a ? pct(a.c, a.a) : null} />
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <BackLink href="/student">Dashboard</BackLink>
      <PageHeader title={course.title} subtitle={course.description}
        actions={<>
          <RetryMistakesButton courseId={id} />
          <Link href="/student/prompt-writing" className="btn-secondary">Part B: prompt writing</Link>
        </>} />
      <StartTestForms
        courseId={id}
        sections={all.map((s) => ({ id: s.id, name: s.name, group: s.part !== 'domain' ? 'Section I · Computing core' : s.program === program ? `Section II · ${s.program} (your programme)` : `Section II · ${s.program ?? 'Other'}` }))}
        mockHint={hasDomain ? (mine.length ? `Your paper: 10 Computing Core sections + ${mine.length} ${program} Domain Core sections.` : 'Your department has no programme set, so the mock test uses the Computing Core sections only.') : undefined}
      />
      <Card title="Sections and your accuracy">
        {hasDomain && <h3 className="mb-2 text-sm font-semibold text-slate-600">Section I · Computing core (75%)</h3>}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{core.map(sectionCard)}</div>
        {mine.length > 0 && <>
          <h3 className="mb-2 mt-6 text-sm font-semibold text-slate-600">Section II · {program} domain core (25%)</h3>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{mine.map(sectionCard)}</div>
        </>}
        {others.length > 0 && (
          <details className="mt-6">
            <summary className="cursor-pointer text-sm font-semibold text-slate-600">Other programmes&apos; domain sections ({others.length})</summary>
            <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{others.map(sectionCard)}</div>
          </details>
        )}
      </Card>
      <Card title="Study resources">
        <Resources resources={resources ?? []} sections={all.map((s) => ({ id: s.id, name: s.name }))} />
      </Card>
    </div>
  );
}
