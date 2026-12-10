'use server';

import { revalidatePath } from 'next/cache';
import { assertRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Profile } from '@/lib/types';

type Result = { ok?: string; error?: string };

/**
 * dept_focal's own content-authoring pathway for department-owned courses. Deliberately
 * separate from app/actions/admin.ts (which stays super_admin-only for the global/shared
 * course) so the two pathways never cross: a dept_focal can never touch the global NSCT
 * course, and an edit here never affects another department.
 */
async function deptDb(): Promise<{ db: Awaited<ReturnType<typeof createClient>>; me: Profile }> {
  const me = await assertRole('super_admin', 'dept_focal');
  // Writes go through the caller's own client, so RLS (course_dept_focal / section_dept_focal /
  // is_focal_of) is the real enforcement, same pattern as admin.ts's adminDb().
  return { db: await createClient(), me };
}

function slugify(s: string) {
  return s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'course';
}

function done(path: string, msg = 'Saved.'): Result {
  revalidatePath(path, 'layout');
  return { ok: msg };
}

async function resolveDepartmentId(me: Profile, form: FormData): Promise<string | null> {
  if (me.role === 'dept_focal') return me.department_id;
  return String(form.get('department_id') ?? '') || null;
}

/** Create a course owned by the caller's own department (or, for super_admin, a chosen department). */
export async function createDeptCourse(_: unknown, form: FormData): Promise<Result> {
  const { db, me } = await deptDb();
  const departmentId = await resolveDepartmentId(me, form);
  const title = String(form.get('title') ?? '').trim();
  const description = String(form.get('description') ?? '').trim() || null;
  if (!departmentId) return { error: 'Department is required.' };
  if (!title) return { error: 'Title is required.' };
  const { data: dept } = await db.from('departments').select('code, name').eq('id', departmentId).single();
  const prefix = (dept?.code || dept?.name || 'DEPT').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'DEPT';
  const code = `${prefix}-${slugify(title).toUpperCase().slice(0, 20)}`;
  const { error } = await db.from('courses').insert({ code, title, description, department_id: departmentId });
  return error ? { error: error.code === '23505' ? 'A course with a similar title already exists in this department.' : error.message }
    : done('/focal/courses', 'Course created.');
}

export async function updateDeptCourse(id: string, data: { title?: string; description?: string; is_published?: boolean }): Promise<Result> {
  const { db } = await deptDb();
  const { error } = await db.from('courses').update(data).eq('id', id);
  return error ? { error: error.message } : done('/focal/courses');
}

export async function deleteDeptCourse(id: string): Promise<Result> {
  const { db } = await deptDb();
  const { error } = await db.from('courses').delete().eq('id', id);
  return error ? { error: error.message } : done('/focal/courses');
}

/** Create a subject (course_section) within one of the department's own courses. */
export async function createDeptSection(_: unknown, form: FormData): Promise<Result> {
  const { db } = await deptDb();
  const course_id = String(form.get('course_id') ?? '');
  const name = String(form.get('name') ?? '').trim();
  const description = String(form.get('description') ?? '').trim() || null;
  if (!course_id || !name) return { error: 'Course and name are required.' };
  const { count } = await db.from('course_sections').select('id', { count: 'exact', head: true }).eq('course_id', course_id);
  const { error } = await db.from('course_sections').insert({
    course_id, name, slug: slugify(name), part: 'core', weight: 0, description, sort_order: (count ?? 0) + 1,
  });
  return error ? { error: error.code === '23505' ? 'A subject with that name already exists in this course.' : error.message }
    : done(`/focal/courses/${course_id}`, 'Subject added.');
}

export async function deleteDeptSection(id: string, courseId: string): Promise<Result> {
  const { db } = await deptDb();
  const { error } = await db.from('course_sections').delete().eq('id', id);
  return error ? { error: error.message } : done(`/focal/courses/${courseId}`);
}
