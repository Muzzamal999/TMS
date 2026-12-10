import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, Empty, PageHeader, ProgressBar, ScoreBadge, Stat, pct } from '@/components/ui';
import { AttemptList, ATTEMPT_SELECT, type AttemptRow } from '@/components/AttemptList';
import type { StudentSummary } from '@/lib/types';
import { Leaderboard } from '@/components/Leaderboard';
import { RetryMistakesButton } from './RetryMistakesButton';

export default async function StudentHome() {
  const me = await requireRole('student');
  const db = await createClient();
  const [{ data: courses }, { data: summary }, { data: attempts }, { data: stats }, { data: dept }] = await Promise.all([
    db.from('courses').select('id, code, title, description').order('title'),
    db.from('v_student_summary').select('*').eq('student_id', me.id).maybeSingle(),
    db.from('attempts').select(ATTEMPT_SELECT).eq('student_id', me.id).order('started_at', { ascending: false }).limit(5),
    db.from('v_section_stats').select('course_id, answered, correct').eq('student_id', me.id),
    me.department_id ? db.from('departments').select('name, program, universities(name)').eq('id', me.department_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const s = summary as StudentSummary | null;
  const perCourse = new Map<string, { a: number; c: number }>();
  for (const x of stats ?? []) {
    const e = perCourse.get(x.course_id) ?? { a: 0, c: 0 };
    e.a += x.answered; e.c += x.correct; perCourse.set(x.course_id, e);
  }
  const d = dept as { name: string; program: string | null; universities: { name: string } | null } | null;
  return (
    <div className="space-y-6">
      <PageHeader title={`Welcome${me.full_name ? `, ${me.full_name.split(' ')[0]}` : ''}`} subtitle={d ? `${d.name}${d.program ? ` (${d.program})` : ''} · ${d.universities?.name ?? ''}` : undefined} />
      <div className="stagger-children grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Tests taken" value={s?.attempts ?? 0} />
        <Stat label="Questions answered" value={s?.questions_answered ?? 0} />
        <Stat label="Accuracy" value={<ScoreBadge score={s ? pct(s.questions_correct, s.questions_answered) : null} />} />
        <Stat label="Best mock" value={<ScoreBadge score={s?.best_mock} />} />
      </div>
      <Card title="My courses">
        {!courses?.length ? (
          <Empty>No courses are assigned to your department yet. Please contact your department focal person.</Empty>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {courses.map((c) => {
              const p = perCourse.get(c.id);
              return (
                <Link key={c.id} href={`/student/courses/${c.id}`} className="rounded-xl border border-slate-200 p-4 transition hover:border-brand-500 hover:shadow">
                  <div className="text-xs font-semibold text-brand-600">{c.code}</div>
                  <div className="font-semibold text-slate-900">{c.title}</div>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500">{c.description}</p>
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                    <ProgressBar value={p ? pct(p.c, p.a) : null} />
                    <span className="whitespace-nowrap">{p ? `${pct(p.c, p.a)}% of ${p.a}` : 'Not started'}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Card>
      {(courses ?? []).map((c) => (
        <div key={c.id} className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <Card title={`Department leaderboard · ${c.code}`}><Leaderboard courseId={c.id} /></Card>
          <Card title="Quick practice">
            <div className="flex flex-col items-start gap-3">
              <Link href={`/student/courses/${c.id}`} className="btn-primary">Start a test</Link>
              <RetryMistakesButton courseId={c.id} />
              <Link href="/student/prompt-writing" className="btn-secondary">Part B: prompt writing</Link>
            </div>
            <p className="mt-3 text-xs text-slate-500">&quot;Retry my mistakes&quot; builds a 20-question set from questions you last got wrong or skipped.</p>
          </Card>
        </div>
      ))}
      <Card title="Recent tests" actions={<Link href="/student/history" className="link text-sm">All tests</Link>}>
        <AttemptList attempts={(attempts ?? []) as unknown as AttemptRow[]} resumable />
      </Card>
    </div>
  );
}
