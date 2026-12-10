import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { BackLink, Badge, Card, DifficultyBadge, PageHeader, ScoreBadge, Stat, fmtDate, pct } from '@/components/ui';
import { ReviewList } from './ReviewList';

type ReviewRow = {
  question_id: string; pos: number; section_name: string; topic: string | null; difficulty: string;
  question: string; options: string[]; selected_index: number | null; correct_index: number; is_correct: boolean; explanation: string | null;
};

export default async function AttemptReview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireRole();
  const db = await createClient();
  const { data: attempt } = await db.from('attempts')
    .select('id, student_id, mode, difficulty, total, correct, score, started_at, submitted_at, time_limit_minutes, courses(id, title), course_sections(name), profiles(full_name, email)')
    .eq('id', id).maybeSingle();
  if (!attempt) notFound();
  if (!attempt.submitted_at) {
    return (
      <Card title="Test in progress">
        <p className="mb-3 text-sm">This test has not been submitted yet.</p>
        {attempt.student_id === me.id && <Link className="btn-primary" href={`/student/test/${id}`}>Resume test</Link>}
      </Card>
    );
  }
  const { data: rows } = await db.rpc('get_attempt_review', { p_attempt: id });
  const review = (rows ?? []) as ReviewRow[];
  const course = attempt.courses as unknown as { id: string; title: string } | null;
  const student = attempt.profiles as unknown as { full_name: string; email: string } | null;
  const section = attempt.course_sections as unknown as { name: string } | null;
  const mins = Math.max(1, Math.round((new Date(attempt.submitted_at).getTime() - new Date(attempt.started_at).getTime()) / 60000));

  // per-section breakdown
  const bySec = new Map<string, { a: number; c: number }>();
  for (const r of review) {
    const e = bySec.get(r.section_name) ?? { a: 0, c: 0 };
    e.a++; if (r.is_correct) e.c++; bySec.set(r.section_name, e);
  }
  const byDiff = ['easy', 'medium', 'hard'].map((d) => {
    const list = review.filter((r) => r.difficulty === d);
    return { d, a: list.length, c: list.filter((r) => r.is_correct).length };
  });
  const unanswered = review.filter((r) => r.selected_index == null).length;

  return (
    <div className="space-y-6">
      <BackLink href={me.role === 'student' ? '/student/history' : `/students/${attempt.student_id}`}>Back</BackLink>
      <PageHeader
        title={`${attempt.mode === 'mock' ? 'Mock test' : 'Practice test'} result`}
        subtitle={<>{course?.title}{section ? ` · ${section.name}` : ''} · {fmtDate(attempt.submitted_at, true)}{me.role !== 'student' && student ? ` · ${student.full_name || student.email}` : ''}</>}
        actions={me.role === 'student' && course ? <Link className="btn-primary" href={`/student/courses/${course.id}`}>Practise again</Link> : undefined}
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Score" value={<ScoreBadge score={attempt.score} />} />
        <Stat label="Correct" value={`${attempt.correct} / ${attempt.total}`} hint={unanswered ? `${unanswered} unanswered` : undefined} />
        <Stat label="Time taken" value={`${mins} min`} hint={attempt.time_limit_minutes ? `limit ${attempt.time_limit_minutes} min` : 'untimed'} />
        <Stat label="Level" value={attempt.mode === 'mock' ? <Badge>Mixed</Badge> : <DifficultyBadge d={attempt.difficulty} />} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="By section">
          <ul className="space-y-1 text-sm">
            {[...bySec.entries()].map(([name, v]) => (
              <li key={name} className="flex items-center justify-between gap-2"><span>{name}</span><span className="text-slate-500">{v.c}/{v.a} <ScoreBadge score={pct(v.c, v.a)} /></span></li>
            ))}
          </ul>
        </Card>
        <Card title="By difficulty">
          <ul className="space-y-1 text-sm">
            {byDiff.filter((x) => x.a).map((x) => (
              <li key={x.d} className="flex items-center justify-between"><DifficultyBadge d={x.d} /><span className="text-slate-500">{x.c}/{x.a} <ScoreBadge score={pct(x.c, x.a)} /></span></li>
            ))}
          </ul>
        </Card>
      </div>
      <Card title="Answers and explanations"><ReviewList rows={review} /></Card>
    </div>
  );
}
