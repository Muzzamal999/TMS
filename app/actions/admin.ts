'use server';

import { revalidatePath } from 'next/cache';
import { assertRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ImportResult } from '@/components/BulkImport';

type Result = { ok?: string; error?: string };
type Row = Record<string, string>;

async function adminDb() {
  await assertRole('super_admin');
  // Admin writes go through the user's own client, so RLS ("is_admin") is enforced in the database too.
  return createClient();
}

function done(path: string, msg = 'Saved.'): Result {
  revalidatePath(path, 'layout');
  return { ok: msg };
}

// ---------- universities & departments ----------
export async function createUniversity(_: unknown, form: FormData): Promise<Result> {
  const db = await adminDb();
  const name = String(form.get('name') ?? '').trim();
  const city = String(form.get('city') ?? '').trim() || null;
  if (!name) return { error: 'Name is required.' };
  const { error } = await db.from('universities').insert({ name, city });
  return error ? { error: error.code === '23505' ? 'That university already exists.' : error.message } : done('/admin', 'University added.');
}

export async function deleteUniversity(id: string): Promise<Result> {
  const db = await adminDb();
  const { error } = await db.from('universities').delete().eq('id', id);
  return error ? { error: error.message } : done('/admin');
}

export async function createDepartment(_: unknown, form: FormData): Promise<Result> {
  const db = await adminDb();
  const university_id = String(form.get('university_id') ?? '');
  const name = String(form.get('name') ?? '').trim();
  const code = String(form.get('code') ?? '').trim() || null;
  const program = String(form.get('program') ?? '').trim() || null;
  if (!university_id || !name) return { error: 'University and name are required.' };
  const { error } = await db.from('departments').insert({ university_id, name, code, program });
  return error ? { error: error.code === '23505' ? 'That department already exists in this university.' : error.message } : done('/admin', 'Department added.');
}

export async function updateDepartment(id: string, data: { name: string; code: string; program: string }): Promise<Result> {
  const db = await adminDb();
  const { error } = await db.from('departments').update({ name: data.name.trim(), code: data.code.trim() || null, program: data.program || null }).eq('id', id);
  return error ? { error: error.message } : done('/admin');
}

export async function deleteDepartment(id: string): Promise<Result> {
  const db = await adminDb();
  const { error } = await db.from('departments').delete().eq('id', id);
  return error ? { error: error.message } : done('/admin');
}

// ---------- courses ----------
export async function createCourse(_: unknown, form: FormData): Promise<Result> {
  const db = await adminDb();
  const code = String(form.get('code') ?? '').trim().toUpperCase();
  const title = String(form.get('title') ?? '').trim();
  const description = String(form.get('description') ?? '').trim() || null;
  if (!code || !title) return { error: 'Code and title are required.' };
  const { error } = await db.from('courses').insert({ code, title, description });
  return error ? { error: error.code === '23505' ? 'A course with that code exists.' : error.message } : done('/admin/courses', 'Course created.');
}

export async function updateCourse(id: string, data: { title?: string; description?: string; is_published?: boolean }): Promise<Result> {
  const db = await adminDb();
  const { error } = await db.from('courses').update(data).eq('id', id);
  return error ? { error: error.message } : done('/admin/courses');
}

export async function deleteCourse(id: string): Promise<Result> {
  const db = await adminDb();
  const { error } = await db.from('courses').delete().eq('id', id);
  return error ? { error: error.message } : done('/admin/courses');
}

export async function createSection(_: unknown, form: FormData): Promise<Result> {
  const db = await adminDb();
  const course_id = String(form.get('course_id'));
  const name = String(form.get('name') ?? '').trim();
  if (!name) return { error: 'Name is required.' };
  const part = String(form.get('part') ?? 'core');
  const program = String(form.get('program') ?? '').trim() || null;
  const weight = Number(form.get('weight') ?? 0) || 0;
  const description = String(form.get('description') ?? '').trim() || null;
  const { count } = await db.from('course_sections').select('id', { count: 'exact', head: true }).eq('course_id', course_id);
  const { error } = await db.from('course_sections').insert({
    course_id, name, slug: slugify(name), part, program: part === 'domain' ? program : null, weight, description, sort_order: (count ?? 0) + 1,
  });
  return error ? { error: error.code === '23505' ? 'A section with that name exists.' : error.message } : done(`/admin/courses/${course_id}`, 'Section added.');
}

export async function deleteSection(id: string, courseId: string): Promise<Result> {
  const db = await adminDb();
  const { error } = await db.from('course_sections').delete().eq('id', id);
  return error ? { error: error.message } : done(`/admin/courses/${courseId}`);
}

export async function setCourseDepartment(courseId: string, departmentId: string, assigned: boolean): Promise<Result> {
  const db = await adminDb();
  const { error } = assigned
    ? await db.from('course_departments').upsert({ course_id: courseId, department_id: departmentId })
    : await db.from('course_departments').delete().eq('course_id', courseId).eq('department_id', departmentId);
  return error ? { error: error.message } : done('/admin');
}

export async function assignCourseToAll(courseId: string): Promise<Result> {
  const db = await adminDb();
  const { data: depts } = await db.from('departments').select('id');
  if (!depts?.length) return { error: 'There are no departments yet.' };
  const { error } = await db.from('course_departments').upsert(depts.map((d) => ({ course_id: courseId, department_id: d.id })));
  return error ? { error: error.message } : done('/admin', `Assigned to ${depts.length} department(s).`);
}

// ---------- resources ----------
export async function createResource(_: unknown, form: FormData): Promise<Result> {
  const db = await adminDb();
  const course_id = String(form.get('course_id'));
  const title = String(form.get('title') ?? '').trim();
  const kind = String(form.get('kind') ?? 'link');
  const url = String(form.get('url') ?? '').trim() || null;
  const content = String(form.get('content') ?? '').trim() || null;
  const section_id = String(form.get('section_id') ?? '') || null;
  if (!title) return { error: 'Title is required.' };
  if (kind !== 'note' && !url) return { error: 'A URL is required for links, videos and PDFs.' };
  const { error } = await db.from('resources').insert({ course_id, title, kind, url, content, section_id });
  return error ? { error: error.message } : done(`/admin/courses/${course_id}`, 'Resource added.');
}

export async function deleteResource(id: string, courseId: string): Promise<Result> {
  const db = await adminDb();
  const { error } = await db.from('resources').delete().eq('id', id);
  return error ? { error: error.message } : done(`/admin/courses/${courseId}`);
}

/** Columns: title, type (link|video|pdf|note), url, section, content */
export async function importResources(courseId: string, rows: Row[]): Promise<ImportResult> {
  const db = await adminDb();
  const sections = await sectionMap(db, courseId);
  const res: ImportResult = { ok: 0, errors: [] };
  const insert: Record<string, unknown>[] = [];
  rows.forEach((r, i) => {
    const title = (r.title || '').trim();
    const kind = (r.type || r.kind || 'link').trim().toLowerCase();
    const url = (r.url || r.link || '').trim() || null;
    const content = (r.content || r.description || r.notes || '').trim() || null;
    if (!title) return res.errors.push(`Row ${i + 2}: title is empty`);
    if (!['link', 'video', 'pdf', 'note'].includes(kind)) return res.errors.push(`Row ${i + 2}: type must be link, video, pdf or note`);
    if (kind !== 'note' && !url) return res.errors.push(`Row ${i + 2}: url is required for ${kind}`);
    let section_id: string | null = null;
    if (r.section) {
      section_id = sections.get(r.section.trim().toLowerCase()) ?? null;
      if (!section_id) return res.errors.push(`Row ${i + 2}: unknown section "${r.section}"`);
    }
    insert.push({ course_id: courseId, title, kind, url, content, section_id });
  });
  if (insert.length) {
    const { error } = await db.from('resources').insert(insert);
    if (error) throw new Error(error.message);
    res.ok = insert.length;
  }
  revalidatePath(`/admin/courses/${courseId}`);
  return res;
}

// ---------- questions ----------
/**
 * Columns: section, topic, difficulty (easy|medium|hard), question, option_a, option_b, option_c, option_d,
 * answer (A-D or 1-4 or the exact option text), explanation.
 * Unknown sections are created automatically.
 */
export async function importQuestions(courseId: string, rows: Row[]): Promise<ImportResult> {
  const db = await adminDb();
  const sections = await sectionMap(db, courseId);
  const res: ImportResult = { ok: 0, errors: [] };
  const insert: Record<string, unknown>[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const n = i + 2;
    const sectionName = (r.section || r.subject || '').trim();
    const question = (r.question || r.statement || '').trim();
    const options = ['option_a', 'option_b', 'option_c', 'option_d', 'option_e']
      .map((k) => (r[k] ?? '').trim()).filter(Boolean);
    const difficulty = normDifficulty(r.difficulty || r.level || 'medium');
    if (!sectionName) { res.errors.push(`Row ${n}: section is empty`); continue; }
    if (!question) { res.errors.push(`Row ${n}: question is empty`); continue; }
    if (options.length < 2) { res.errors.push(`Row ${n}: needs at least option_a and option_b`); continue; }
    if (!difficulty) { res.errors.push(`Row ${n}: difficulty must be easy, medium or hard`); continue; }
    const correct = parseAnswer(r.answer || r.correct || r.correct_answer || '', options);
    if (correct == null) { res.errors.push(`Row ${n}: answer "${r.answer}" does not match an option (use A, B, C or D)`); continue; }

    let section_id = sections.get(sectionName.toLowerCase());
    if (!section_id) {
      const { data, error } = await db.from('course_sections')
        .insert({ course_id: courseId, name: sectionName, slug: slugify(sectionName), sort_order: sections.size + 1 })
        .select('id').single();
      if (error || !data) { res.errors.push(`Row ${n}: could not create section "${sectionName}": ${error?.message}`); continue; }
      section_id = data.id as string;
      sections.set(sectionName.toLowerCase(), section_id);
      sections.set(slugify(sectionName), section_id);
    }
    insert.push({
      course_id: courseId, section_id, topic: (r.topic || '').trim() || null, difficulty, question, options,
      correct_index: correct, explanation: (r.explanation || '').trim() || null,
    });
  }

  if (insert.length) {
    const { error, count } = await db.from('questions')
      .upsert(insert, { onConflict: 'section_id,fingerprint', ignoreDuplicates: true, count: 'exact' });
    if (error) throw new Error(error.message);
    res.ok = count ?? insert.length;
    const dupes = insert.length - res.ok;
    if (dupes > 0) res.errors.push(`${dupes} question(s) already existed in the same section and were skipped`);
  }
  revalidatePath(`/admin/courses/${courseId}`, 'layout');
  return res;
}

export async function deleteQuestion(id: string, courseId: string): Promise<Result> {
  const db = await adminDb();
  const { error } = await db.from('questions').delete().eq('id', id);
  return error ? { error: error.message } : done(`/admin/courses/${courseId}`);
}

export async function updateQuestion(id: string, courseId: string, data: {
  question: string; options: string[]; correct_index: number; difficulty: string; topic: string; explanation: string;
}): Promise<Result> {
  await assertRole('super_admin');
  const db = await createClient();
  const { error } = await db.from('questions').update({
    question: data.question, options: data.options, correct_index: data.correct_index,
    difficulty: data.difficulty, topic: data.topic || null, explanation: data.explanation || null,
  }).eq('id', id);
  return error ? { error: error.message } : done(`/admin/courses/${courseId}`);
}

/** Admin-only export of the full bank (with answers), used for the "export questions" button. */
export async function exportQuestions(courseId: string): Promise<Record<string, string>[]> {
  await assertRole('super_admin');
  const db = createAdminClient();
  const out: Record<string, string>[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from('questions')
      .select('topic, difficulty, question, options, correct_index, explanation, course_sections(name, sort_order)')
      .eq('course_id', courseId).order('created_at').range(from, from + 999);
    if (!data?.length) break;
    for (const q of data) {
      const opts = q.options as string[];
      out.push({
        section: (q.course_sections as unknown as { name: string }).name, topic: q.topic ?? '', difficulty: q.difficulty,
        question: q.question, option_a: opts[0] ?? '', option_b: opts[1] ?? '', option_c: opts[2] ?? '', option_d: opts[3] ?? '',
        answer: 'ABCDE'[q.correct_index], explanation: q.explanation ?? '',
      });
    }
    if (data.length < 1000) break;
  }
  return out;
}

// ---------- helpers ----------
async function sectionMap(db: Awaited<ReturnType<typeof createClient>>, courseId: string) {
  const { data } = await db.from('course_sections').select('id, name, slug').eq('course_id', courseId);
  const m = new Map<string, string>();
  for (const s of data ?? []) { m.set(s.name.toLowerCase(), s.id); m.set(s.slug, s.id); }
  return m;
}

function slugify(s: string) {
  return s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
}

function normDifficulty(d: string): string | null {
  const v = d.trim().toLowerCase();
  if (['easy', 'low', 'e', '1'].includes(v)) return 'easy';
  if (['medium', 'med', 'moderate', 'm', '2'].includes(v)) return 'medium';
  if (['hard', 'high', 'difficult', 'h', '3'].includes(v)) return 'hard';
  return null;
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
