'use server';

import { revalidatePath } from 'next/cache';
import { assertRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

type Result = { ok?: string; error?: string };

function done(path: string, msg = 'Saved.'): Result {
  revalidatePath(path, 'layout');
  return { ok: msg };
}

/** A university_admin creates a department within their own university (RLS: dept_university_admin). */
export async function createUniversityDepartment(_: unknown, form: FormData): Promise<Result> {
  const me = await assertRole('university_admin');
  const db = await createClient();
  const name = String(form.get('name') ?? '').trim();
  const code = String(form.get('code') ?? '').trim() || null;
  const program = String(form.get('program') ?? '').trim() || null;
  if (!name) return { error: 'Name is required.' };
  const { error } = await db.from('departments').insert({ university_id: me.university_id, name, code, program });
  return error ? { error: error.code === '23505' ? 'That department already exists.' : error.message }
    : done('/university-admin', 'Department added.');
}
