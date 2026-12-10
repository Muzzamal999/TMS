'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { assertRole } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { generatePassword } from '@/lib/passwords';
import type { Profile } from '@/lib/types';
import type { ImportResult } from '@/components/BulkImport';

type Row = Record<string, string>;

async function loginUrl() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}/login`;
}

/** Admin can manage any department; a department focal person only their own. */
async function assertCanManageDepartment(departmentId: string): Promise<Profile> {
  const me = await assertRole('super_admin', 'dept_focal');
  if (me.role === 'dept_focal' && me.department_id !== departmentId) {
    throw new Error('You can only manage students of your own department.');
  }
  return me;
}

async function assertCanManageStudent(studentId: string) {
  const db = createAdminClient();
  const { data: student } = await db.from('profiles').select('id, role, department_id').eq('id', studentId).single();
  if (!student) throw new Error('User not found.');
  const me = await assertRole('super_admin', 'dept_focal');
  if (me.role === 'dept_focal' && (student.role !== 'student' || student.department_id !== me.department_id)) {
    throw new Error('You can only manage students of your own department.');
  }
  return { db, student, me };
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 30) || 'x';
}

/**
 * Explicitly set the new profile row's role/scope right after auth.admin.createUser() succeeds,
 * instead of relying solely on the handle_new_user() DB trigger to read it from app_metadata.
 * Belt-and-suspenders: the trigger should already do this, but a stale/out-of-sync trigger
 * deployment must never leave an account with the wrong role.
 */
async function ensureProfileScope(
  db: ReturnType<typeof createAdminClient>,
  userId: string,
  fields: { role: string; university_id?: string | null; department_id?: string | null; course_section_id?: string | null },
) {
  await db.from('profiles').update({ university_id: null, department_id: null, course_section_id: null, ...fields }).eq('id', userId);
}

/**
 * Bulk register students into a department. Columns: full_name, roll_no, email (optional).
 * Students without an email get one generated from roll number + department code.
 */
export async function registerStudents(departmentId: string, rows: Row[]): Promise<ImportResult> {
  await assertCanManageDepartment(departmentId);
  const db = createAdminClient();
  const { data: dept } = await db.from('departments').select('id, name, code, universities(name)').eq('id', departmentId).single();
  if (!dept) throw new Error('Department not found.');
  const uniName = (dept.universities as unknown as { name: string } | null)?.name ?? '';
  const url = await loginUrl();

  const result: ImportResult = { ok: 0, errors: [], credentials: [] };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const full_name = (r.full_name || r.name || r.student_name || '').trim();
    const roll_no = (r.roll_no || r.roll_number || r.registration_no || '').trim();
    let email = (r.email || '').trim().toLowerCase();
    if (!full_name) { result.errors.push(`Row ${i + 2}: full_name is empty`); continue; }
    if (!email) {
      if (!roll_no) { result.errors.push(`Row ${i + 2} (${full_name}): needs an email or a roll_no`); continue; }
      email = `${slug(roll_no)}.${slug(dept.code || dept.name)}@students.lms.local`;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { result.errors.push(`Row ${i + 2} (${full_name}): invalid email "${email}"`); continue; }
    const password = generatePassword();
    const { data, error } = await db.auth.admin.createUser({
      email, password, email_confirm: true,
      app_metadata: { role: 'student', department_id: departmentId, must_change_password: true },
      user_metadata: { full_name, roll_no },
    });
    if (error) {
      result.errors.push(`Row ${i + 2} (${full_name}): ${/already|registered|exists/i.test(error.message) ? `${email} is already registered` : error.message}`);
      continue;
    }
    await ensureProfileScope(db, data.user.id, { role: 'student', department_id: departmentId });
    result.ok++;
    result.credentials!.push({
      'Full name': full_name, 'Roll no': roll_no, Email: email, Password: password,
      Department: dept.name, University: uniName, 'Login URL': url,
    });
  }
  revalidatePath('/focal', 'layout');
  revalidatePath('/admin', 'layout');
  return result;
}

/** Create a single student (form on department pages). */
export async function addStudent(departmentId: string, data: { full_name: string; roll_no: string; email: string }) {
  return registerStudents(departmentId, [data]);
}

/** Generate a new password for a student or focal person. Returns it once. */
export async function resetPassword(userId: string): Promise<{ password?: string; email?: string; error?: string }> {
  try {
    const { db } = await assertCanManageStudent(userId);
    const password = generatePassword();
    const { data, error } = await db.auth.admin.updateUserById(userId, { password });
    if (error) return { error: error.message };
    await db.from('profiles').update({ must_change_password: true }).eq('id', userId);
    return { password, email: data.user.email };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

export async function deleteUser(userId: string): Promise<{ error?: string }> {
  try {
    const { db, me } = await assertCanManageStudent(userId);
    if (userId === me.id) return { error: 'You cannot delete your own account.' };
    const { error } = await db.auth.admin.deleteUser(userId);
    if (error) return { error: error.message };
    revalidatePath('/', 'layout');
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/** Super admin (direct shortcut) or the department's hod: create a department focal person. */
export async function createDeptFocal(departmentId: string, full_name: string, email: string): Promise<{ password?: string; error?: string }> {
  try {
    const me = await assertRole('super_admin', 'hod');
    if (me.role === 'hod' && me.department_id !== departmentId) {
      return { error: 'You can only manage your own department.' };
    }
    email = email.trim().toLowerCase();
    if (!full_name.trim() || !email) return { error: 'Name and email are required.' };
    const db = createAdminClient();
    const password = generatePassword();
    const { data, error } = await db.auth.admin.createUser({
      email, password, email_confirm: true,
      app_metadata: { role: 'dept_focal', department_id: departmentId, must_change_password: true },
      user_metadata: { full_name: full_name.trim() },
    });
    if (error) return { error: error.message };
    await ensureProfileScope(db, data.user.id, { role: 'dept_focal', department_id: departmentId });
    revalidatePath('/admin', 'layout');
    revalidatePath('/hod', 'layout');
    return { password };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/** Super admin: create a university_admin account for one university. */
export async function createUniversityAdmin(universityId: string, full_name: string, email: string): Promise<{ password?: string; error?: string }> {
  try {
    await assertRole('super_admin');
    email = email.trim().toLowerCase();
    if (!full_name.trim() || !email) return { error: 'Name and email are required.' };
    const db = createAdminClient();
    const password = generatePassword();
    const { data, error } = await db.auth.admin.createUser({
      email, password, email_confirm: true,
      app_metadata: { role: 'university_admin', university_id: universityId, must_change_password: true },
      user_metadata: { full_name: full_name.trim() },
    });
    if (error) return { error: error.message };
    await ensureProfileScope(db, data.user.id, { role: 'university_admin', university_id: universityId });
    revalidatePath('/admin', 'layout');
    return { password };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/** Super admin (shortcut) or a university_admin for their own university: create the university_focal account. */
export async function createUniversityFocal(universityId: string, full_name: string, email: string): Promise<{ password?: string; error?: string }> {
  try {
    const me = await assertRole('super_admin', 'university_admin');
    if (me.role === 'university_admin' && me.university_id !== universityId) {
      return { error: 'You can only manage your own university.' };
    }
    email = email.trim().toLowerCase();
    if (!full_name.trim() || !email) return { error: 'Name and email are required.' };
    const db = createAdminClient();
    const password = generatePassword();
    const { data, error } = await db.auth.admin.createUser({
      email, password, email_confirm: true,
      app_metadata: { role: 'university_focal', university_id: universityId, must_change_password: true },
      user_metadata: { full_name: full_name.trim() },
    });
    if (error) return { error: error.message };
    await ensureProfileScope(db, data.user.id, { role: 'university_focal', university_id: universityId });
    revalidatePath('/university-admin', 'layout');
    return { password };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/** Super admin (shortcut) or a university_focal: create an hod account scoped to one of their university's departments. */
export async function createHod(departmentId: string, full_name: string, email: string): Promise<{ password?: string; error?: string }> {
  try {
    const me = await assertRole('super_admin', 'university_focal');
    const db = createAdminClient();
    if (me.role === 'university_focal') {
      const { data: dept } = await db.from('departments').select('id, university_id').eq('id', departmentId).single();
      if (!dept || dept.university_id !== me.university_id) {
        return { error: 'You can only manage departments in your own university.' };
      }
    }
    email = email.trim().toLowerCase();
    if (!full_name.trim() || !email) return { error: 'Name and email are required.' };
    const password = generatePassword();
    const { data, error } = await db.auth.admin.createUser({
      email, password, email_confirm: true,
      app_metadata: { role: 'hod', department_id: departmentId, must_change_password: true },
      user_metadata: { full_name: full_name.trim() },
    });
    if (error) return { error: error.message };
    await ensureProfileScope(db, data.user.id, { role: 'hod', department_id: departmentId });
    revalidatePath('/university-focal', 'layout');
    return { password };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/** Super admin (shortcut) or a dept_focal for their own department's own course: create a teacher account scoped to one subject. */
export async function createTeacher(courseSectionId: string, full_name: string, email: string): Promise<{ password?: string; error?: string }> {
  try {
    const me = await assertRole('super_admin', 'dept_focal');
    const db = createAdminClient();
    const { data: section } = await db
      .from('course_sections')
      .select('id, course_id, courses(department_id)')
      .eq('id', courseSectionId)
      .single();
    const deptId = (section?.courses as unknown as { department_id: string | null } | null)?.department_id ?? null;
    if (!section || !deptId) return { error: 'Teachers can only be assigned to a department-owned subject.' };
    if (me.role === 'dept_focal' && deptId !== me.department_id) {
      return { error: "You can only manage subjects in your own department's courses." };
    }
    email = email.trim().toLowerCase();
    if (!full_name.trim() || !email) return { error: 'Name and email are required.' };
    const password = generatePassword();
    const { data, error } = await db.auth.admin.createUser({
      email, password, email_confirm: true,
      app_metadata: { role: 'teacher', course_section_id: courseSectionId, must_change_password: true },
      user_metadata: { full_name: full_name.trim() },
    });
    if (error) return { error: error.message };
    await ensureProfileScope(db, data.user.id, { role: 'teacher', course_section_id: courseSectionId });
    revalidatePath('/focal', 'layout');
    return { password };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

/** Admin: move a student to another department. */
export async function moveStudent(userId: string, departmentId: string): Promise<{ error?: string }> {
  await assertRole('super_admin');
  const db = createAdminClient();
  const { error } = await db.from('profiles').update({ department_id: departmentId }).eq('id', userId);
  await db.auth.admin.updateUserById(userId, { app_metadata: { department_id: departmentId } });
  revalidatePath('/', 'layout');
  return error ? { error: error.message } : {};
}
