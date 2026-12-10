import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getMyDepartment } from '@/lib/focal';
import { Card, Notice, PageHeader } from '@/components/ui';
import { StudentTable } from '@/components/StudentTable';
import type { StudentSummary } from '@/lib/types';

export default async function FocalStudents({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireRole('focal_person');
  const dept = await getMyDepartment(me.department_id);
  if (!dept) return <Notice tone="warn">Your account is not linked to a department.</Notice>;
  const sp = await searchParams;
  const db = await createClient();
  let q = db.from('v_student_summary').select('*').eq('department_id', dept.id);
  if (sp.q) {
    const term = sp.q.replace(/[%,()]/g, ' ').trim();
    q = q.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,roll_no.ilike.%${term}%`);
  }
  const sort = sp.sort ?? 'name';
  if (sort === 'score') q = q.order('avg_score', { ascending: false, nullsFirst: false });
  else if (sort === 'low') q = q.order('avg_score', { ascending: true, nullsFirst: false });
  else if (sort === 'active') q = q.order('last_active', { ascending: false, nullsFirst: false });
  else q = q.order('roll_no', { nullsFirst: false }).order('full_name');
  const { data } = await q.limit(1000);
  return (
    <div className="space-y-6">
      <PageHeader title="Students" subtitle={`${dept.name} · ${data?.length ?? 0} student(s)`} actions={<Link href="/focal/register" className="btn-primary">Register students</Link>} />
      <Card>
        <form className="mb-4 flex flex-wrap gap-2">
          <input name="q" defaultValue={sp.q} placeholder="Search name, email or roll no" className="input max-w-sm" />
          <select name="sort" defaultValue={sort} className="input max-w-xs">
            <option value="name">Sort: roll no</option><option value="score">Highest average</option><option value="low">Lowest average</option><option value="active">Recently active</option>
          </select>
          <button className="btn-primary">Apply</button>
        </form>
        <StudentTable rows={(data ?? []) as StudentSummary[]} manage />
      </Card>
    </div>
  );
}
