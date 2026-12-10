'use server';

import { redirect } from 'next/navigation';
import { assertRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export async function startTest(_: unknown, form: FormData): Promise<{ error?: string }> {
  await assertRole('student', 'super_admin', 'focal_person');
  const db = await createClient();
  const mode = String(form.get('mode') ?? 'practice');
  const course = String(form.get('course_id'));
  const section = String(form.get('section_id') ?? '') || null;
  const difficulty = String(form.get('difficulty') ?? '') || null;
  const count = Number(form.get('count') ?? 10);
  const timed = form.get('timed') === 'on';
  const source = String(form.get('source') ?? 'all') || 'all';
  const timeLimit = mode === 'mock' ? Number(form.get('time_limit') ?? 120) : timed ? Math.max(5, Math.round(count * 1.5)) : null;
  const { data, error } = await db.rpc('start_attempt', {
    p_course: course, p_mode: mode, p_section: section, p_difficulty: difficulty, p_count: count, p_time_limit: timeLimit, p_source: source,
  });
  if (error) return { error: error.message };
  redirect(`/student/test/${data}`);
}
