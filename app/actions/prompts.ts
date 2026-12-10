'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { assertRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

function words(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Create a draft (starts the 30-minute timer) or reuse the open one, then open the editor. */
export async function startPrompt(taskId: string) {
  const me = await assertRole('student');
  const db = await createClient();
  const { data: open } = await db.from('prompt_submissions').select('id')
    .eq('task_id', taskId).eq('student_id', me.id).is('submitted_at', null).maybeSingle();
  if (!open) {
    const { error } = await db.from('prompt_submissions').insert({ task_id: taskId, text: '', word_count: 0 });
    if (error) throw new Error(error.message);
  }
  redirect(`/student/prompt-writing/${taskId}`);
}

export async function savePromptDraft(id: string, text: string): Promise<{ error?: string }> {
  await assertRole('student');
  const db = await createClient();
  const { error } = await db.from('prompt_submissions').update({ text, word_count: words(text) }).eq('id', id).is('submitted_at', null);
  return error ? { error: error.message } : {};
}

export async function submitPrompt(id: string, text: string, selfScores: Record<string, number> | null): Promise<{ error?: string }> {
  await assertRole('student');
  const db = await createClient();
  const { data, error } = await db.from('prompt_submissions')
    .update({ text, word_count: words(text), self_scores: selfScores, submitted_at: new Date().toISOString() })
    .eq('id', id).is('submitted_at', null).select('id');
  if (error) return { error: error.message };
  if (!data?.length) return { error: 'This prompt was already submitted.' };
  revalidatePath('/student', 'layout');
  return {};
}

export async function discardDraft(id: string): Promise<{ error?: string }> {
  await assertRole('student');
  const db = await createClient();
  const { error } = await db.from('prompt_submissions').delete().eq('id', id).is('submitted_at', null);
  revalidatePath('/student/prompt-writing');
  return error ? { error: error.message } : {};
}

/** Focal person (own department) or admin. The database function enforces the same rule. */
export async function gradeSubmission(id: string, levels: Record<string, number>, feedback: string): Promise<{ error?: string; marks?: number }> {
  await assertRole('super_admin', 'focal_person');
  const db = await createClient();
  const { data, error } = await db.rpc('grade_prompt_submission', { p_id: id, p_levels: levels, p_feedback: feedback });
  if (error) return { error: error.message };
  revalidatePath('/grading');
  revalidatePath(`/prompt-submissions/${id}`);
  return { marks: Number(data) };
}
