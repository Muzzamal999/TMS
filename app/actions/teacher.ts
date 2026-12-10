'use server';

import { revalidatePath } from 'next/cache';
import { assertRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { ImportResult } from '@/components/BulkImport';
import { COGNITIVE_LEVELS, type CognitiveLevel } from '@/lib/types';

type Result = { ok?: string; error?: string };
type Row = Record<string, string>;

/** Every action here is scoped to the teacher's own single subject (course_section_id). */
async function teacherDb() {
  const me = await assertRole('teacher');
  if (!me.course_section_id) throw new Error('Your account is not yet assigned to a subject.');
  const db = await createClient();
  const { data: section } = await db.from('course_sections').select('course_id').eq('id', me.course_section_id).single();
  if (!section) throw new Error('Your assigned subject could not be found.');
  return { db, sectionId: me.course_section_id, courseId: section.course_id as string };
}

function done(path: string, msg = 'Saved.'): Result {
  revalidatePath(path, 'layout');
  return { ok: msg };
}

export async function createTopic(_: unknown, form: FormData): Promise<Result> {
  const { db, sectionId } = await teacherDb();
  const name = String(form.get('name') ?? '').trim();
  const description = String(form.get('description') ?? '').trim() || null;
  if (!name) return { error: 'Name is required.' };
  const { error } = await db.from('topics').insert({ section_id: sectionId, name, description });
  return error ? { error: error.code === '23505' ? 'A topic with that name already exists.' : error.message }
    : done('/teacher', 'Topic created.');
}

export async function deleteTopic(id: string): Promise<Result> {
  const { db } = await teacherDb();
  const { error } = await db.from('topics').delete().eq('id', id);
  return error ? { error: error.message } : done('/teacher');
}

const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

export async function createQuestion(topicId: string, data: {
  question: string; options: string[]; correct_index: number; difficulty: string; cognitive_level: string; explanation: string;
}): Promise<Result> {
  const { db, sectionId, courseId } = await teacherDb();
  const { data: topic } = await db.from('topics').select('id, name, section_id').eq('id', topicId).single();
  if (!topic || topic.section_id !== sectionId) return { error: 'That topic is not in your subject.' };
  if (!DIFFICULTIES.includes(data.difficulty as (typeof DIFFICULTIES)[number])) return { error: 'Invalid difficulty.' };
  const level = COGNITIVE_LEVELS.includes(data.cognitive_level as CognitiveLevel) ? data.cognitive_level : null;
  const { error } = await db.from('questions').insert({
    course_id: courseId, section_id: sectionId, topic_id: topicId, topic: topic.name,
    difficulty: data.difficulty, cognitive_level: level,
    question: data.question, options: data.options, correct_index: data.correct_index,
    explanation: data.explanation || null,
  });
  return error ? { error: error.message } : done(`/teacher/topics/${topicId}`, 'Question added.');
}

export async function updateQuestion(id: string, topicId: string, data: {
  question: string; options: string[]; correct_index: number; difficulty: string; cognitive_level: string; explanation: string;
}): Promise<Result> {
  const { db } = await teacherDb();
  const level = COGNITIVE_LEVELS.includes(data.cognitive_level as CognitiveLevel) ? data.cognitive_level : null;
  const { error } = await db.from('questions').update({
    question: data.question, options: data.options, correct_index: data.correct_index,
    difficulty: data.difficulty, cognitive_level: level, explanation: data.explanation || null,
  }).eq('id', id);
  return error ? { error: error.message } : done(`/teacher/topics/${topicId}`);
}

export async function deleteQuestion(id: string, topicId: string): Promise<Result> {
  const { db } = await teacherDb();
  const { error } = await db.from('questions').delete().eq('id', id);
  return error ? { error: error.message } : done(`/teacher/topics/${topicId}`);
}

function normDifficulty(d: string): string | null {
  const v = d.trim().toLowerCase();
  if (['easy', 'low', 'e', '1'].includes(v)) return 'easy';
  if (['medium', 'med', 'moderate', 'm', '2'].includes(v)) return 'medium';
  if (['hard', 'high', 'difficult', 'h', '3'].includes(v)) return 'hard';
  return null;
}

function normCognitiveLevel(v: string): string | null {
  const s = v.trim().toLowerCase();
  const MAP: Record<string, string> = {
    l1: 'L1', remember: 'L1', l2: 'L2', understand: 'L2', l3: 'L3', apply: 'L3',
    l4: 'L4', analyze: 'L4', l5: 'L5', evaluate: 'L5', l6: 'L6', create: 'L6',
  };
  return MAP[s] ?? null;
}

function parseAnswer(a: string, options: string[]): number | null {
  const v = a.trim();
  if (!v) return null;
  const letter = v.replace(/^option[\s_]*/i, '').toUpperCase();
  if (/^[A-E]$/.test(letter)) { const i = letter.charCodeAt(0) - 65; return i < options.length ? i : null; }
  if (/^[1-5]$/.test(v)) { const i = Number(v) - 1; return i < options.length ? i : null; }
  const i = options.findIndex((o) => o.toLowerCase() === v.toLowerCase());
  return i >= 0 ? i : null;
}

async function topicMap(db: Awaited<ReturnType<typeof createClient>>, sectionId: string) {
  const { data } = await db.from('topics').select('id, name').eq('section_id', sectionId);
  const m = new Map<string, string>();
  for (const t of data ?? []) m.set(t.name.toLowerCase(), t.id);
  return m;
}

/** Columns: topic, difficulty, cognitive_level, question, option_a..e, answer, explanation. Unknown topics are created automatically. */
export async function importQuestions(rows: Row[]): Promise<ImportResult> {
  const { db, sectionId, courseId } = await teacherDb();
  const topics = await topicMap(db, sectionId);
  const res: ImportResult = { ok: 0, errors: [] };
  const insert: Record<string, unknown>[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const n = i + 2;
    const topicName = (r.topic || '').trim();
    const question = (r.question || r.statement || '').trim();
    const options = ['option_a', 'option_b', 'option_c', 'option_d', 'option_e'].map((k) => (r[k] ?? '').trim()).filter(Boolean);
    const difficulty = normDifficulty(r.difficulty || r.level || 'medium');
    const cognitiveLevel = normCognitiveLevel(r.cognitive_level || r.level_bloom || '');
    if (!topicName) { res.errors.push(`Row ${n}: topic is empty`); continue; }
    if (!question) { res.errors.push(`Row ${n}: question is empty`); continue; }
    if (options.length < 2) { res.errors.push(`Row ${n}: needs at least option_a and option_b`); continue; }
    if (!difficulty) { res.errors.push(`Row ${n}: difficulty must be easy, medium or hard`); continue; }
    const correct = parseAnswer(r.answer || r.correct || r.correct_answer || '', options);
    if (correct == null) { res.errors.push(`Row ${n}: answer "${r.answer}" does not match an option`); continue; }

    let topicId = topics.get(topicName.toLowerCase());
    if (!topicId) {
      const { data, error } = await db.from('topics').insert({ section_id: sectionId, name: topicName }).select('id').single();
      if (error || !data) { res.errors.push(`Row ${n}: could not create topic "${topicName}": ${error?.message}`); continue; }
      topicId = data.id as string;
      topics.set(topicName.toLowerCase(), topicId);
    }
    insert.push({
      course_id: courseId, section_id: sectionId, topic_id: topicId, topic: topicName,
      difficulty, cognitive_level: cognitiveLevel, question, options, correct_index: correct,
      explanation: (r.explanation || '').trim() || null,
    });
  }

  if (insert.length) {
    const { error, count } = await db.from('questions')
      .upsert(insert, { onConflict: 'section_id,fingerprint', ignoreDuplicates: true, count: 'exact' });
    if (error) throw new Error(error.message);
    res.ok = count ?? insert.length;
    const dupes = insert.length - res.ok;
    if (dupes > 0) res.errors.push(`${dupes} question(s) already existed and were skipped`);
  }
  revalidatePath('/teacher', 'layout');
  return res;
}
