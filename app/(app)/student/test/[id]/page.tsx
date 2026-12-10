import { notFound, redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { TestRunner, type TestQuestion } from './TestRunner';

export default async function TakeTest({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireRole();
  const db = await createClient();
  const { data: attempt } = await db.from('attempts')
    .select('id, student_id, mode, started_at, submitted_at, time_limit_minutes, courses(title), course_sections(name)')
    .eq('id', id).maybeSingle();
  if (!attempt || attempt.student_id !== me.id) notFound();
  if (attempt.submitted_at) redirect(`/attempts/${id}`);
  const { data: questions, error } = await db.rpc('get_attempt_questions', { p_attempt: id });
  if (error) throw new Error(error.message);
  const deadline = attempt.time_limit_minutes
    ? new Date(attempt.started_at).getTime() + attempt.time_limit_minutes * 60_000
    : null;
  const title = `${attempt.mode === 'mock' ? 'Mock test' : 'Practice'} · ${(attempt.course_sections as unknown as { name: string } | null)?.name ?? (attempt.courses as unknown as { title: string } | null)?.title ?? ''}`;
  return <TestRunner attemptId={id} title={title} questions={(questions ?? []) as TestQuestion[]} deadline={deadline} />;
}
