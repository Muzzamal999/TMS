import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, PageHeader } from '@/components/ui';
import { StudentTable } from '@/components/StudentTable';
import type { StudentSummary } from '@/lib/types';

const PAGE = 100;

export default async function AllStudents({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireRole('super_admin');
  const sp = await searchParams;
  const db = await createClient();
  const page = Math.max(1, Number(sp.page ?? 1));
  const sort = sp.sort ?? 'name';
  let q = db.from('v_student_summary').select('*', { count: 'exact' });
  if (sp.university) q = q.eq('university_id', sp.university);
  if (sp.department) q = q.eq('department_id', sp.department);
  if (sp.q) {
    const term = sp.q.replace(/[%,()]/g, ' ').trim();
    q = q.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,roll_no.ilike.%${term}%`);
  }
  if (sort === 'score') q = q.order('avg_score', { ascending: false, nullsFirst: false });
  else if (sort === 'low') q = q.order('avg_score', { ascending: true, nullsFirst: false });
  else if (sort === 'active') q = q.order('last_active', { ascending: false, nullsFirst: false });
  else if (sort === 'inactive') q = q.order('attempts', { ascending: true });
  else q = q.order('full_name');
  const [{ data, count }, { data: unis }, { data: depts }] = await Promise.all([
    q.range((page - 1) * PAGE, page * PAGE - 1),
    db.from('universities').select('id, name').order('name'),
    db.from('departments').select('id, name, university_id').order('name'),
  ]);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const qs = (p: number) => new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v)) as Record<string, string>, page: String(p) }).toString();

  return (
    <div className="space-y-6">
      <PageHeader title="All students" subtitle={`${count ?? 0} student(s)`} />
      <Card>
        <form className="mb-4 grid gap-3 md:grid-cols-5">
          <input name="q" defaultValue={sp.q} placeholder="Search name, email or roll no" className="input md:col-span-2" />
          <select name="university" defaultValue={sp.university ?? ''} className="input">
            <option value="">All universities</option>
            {(unis ?? []).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <select name="department" defaultValue={sp.department ?? ''} className="input">
            <option value="">All departments</option>
            {(depts ?? []).filter((d) => !sp.university || d.university_id === sp.university).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <div className="flex gap-2">
            <select name="sort" defaultValue={sort} className="input">
              <option value="name">Sort: name</option><option value="score">Highest average</option><option value="low">Lowest average</option>
              <option value="active">Recently active</option><option value="inactive">Fewest tests</option>
            </select>
            <button className="btn-primary">Filter</button>
          </div>
        </form>
        <StudentTable rows={(data ?? []) as StudentSummary[]} showDepartment manage />
        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between text-sm">
            {page > 1 ? <Link className="link" href={`?${qs(page - 1)}`}>← Previous</Link> : <span />}
            <span className="text-slate-500">Page {page} of {pages}</span>
            {page < pages ? <Link className="link" href={`?${qs(page + 1)}`}>Next →</Link> : <span />}
          </div>
        )}
      </Card>
    </div>
  );
}
