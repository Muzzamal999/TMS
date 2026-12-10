import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Badge, Card, Empty, PageHeader } from '@/components/ui';
import { ActionForm } from '@/components/forms/ActionForm';
import { createDeptCourse } from '@/app/actions/dept-courses';

export default async function DeptCourses() {
  const me = await requireRole('dept_focal');
  const db = await createClient();
  const { data: courses } = await db
    .from('courses')
    .select('id, code, title, description, is_published, course_sections(count)')
    .eq('department_id', me.department_id)
    .order('code');
  const n = (x: unknown) => (x as { count: number }[] | null)?.[0]?.count ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Department courses" subtitle="Courses and subjects owned by your department. Teachers you register are each assigned to one subject." />
      <div className="stagger-children grid gap-4 md:grid-cols-2">
        {!courses?.length && <Empty>No department courses yet. Create one below.</Empty>}
        {(courses ?? []).map((c) => (
          <Link key={c.id} href={`/focal/courses/${c.id}`} className="card card-hover hover:border-brand-500">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-brand-600">{c.code}</span>
              {c.is_published ? <Badge tone="green">Published</Badge> : <Badge>Hidden</Badge>}
            </div>
            <div className="mt-1 font-semibold text-slate-900">{c.title}</div>
            {c.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{c.description}</p>}
            <div className="mt-3 text-xs text-slate-600">{n(c.course_sections)} subjects</div>
          </Link>
        ))}
      </div>
      <Card title="Create a course">
        <ActionForm action={createDeptCourse} className="space-y-3" submitLabel="Create course">
          <div><label className="label">Title</label><input name="title" className="input" required placeholder="e.g. Data Structures Lab" /></div>
          <div><label className="label">Description</label><textarea name="description" rows={3} className="input" /></div>
        </ActionForm>
      </Card>
    </div>
  );
}
