import { createClient } from '@/lib/supabase/server';

export async function getMyDepartment(departmentId: string | null) {
  if (!departmentId) return null;
  const db = await createClient();
  const { data } = await db.from('departments').select('id, name, code, program, universities(name)').eq('id', departmentId).maybeSingle();
  if (!data) return null;
  return { ...data, university: (data.universities as unknown as { name: string } | null)?.name ?? '' };
}
