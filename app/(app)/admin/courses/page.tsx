import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Badge, Card, Empty, PageHeader } from '@/components/ui';
import { ActionForm } from '@/components/forms/ActionForm';
import { createCourse } from '@/app/actions/admin';

export default async function Courses() {
  await requireRole('super_admin');
  const db = await createClient();
  const [{ data: courses }, { data: counts }, { data: assigned }] = await Promise.all([
    db.from('courses').select('id, code, title, description, is_published, course_sections(count), resources(count)').order('code'),
    db.from('v_question_counts').select('course_id, questions'),
    db.from('course_departments').select('course_id'),
  ]);
  const qCount = new Map<string, number>();
  for (const c of counts ?? []) qCount.set(c.course_id, (qCount.get(c.course_id) ?? 0) + c.questions);
  const aCount = new Map<string, number>();
  for (const a of assigned ?? []) aCount.set(a.course_id, (aCount.get(a.course_id) ?? 0) + 1);
  const n = (x: unknown) => (x as { count: number }[] | null)?.[0]?.count ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Courses & question bank" subtitle="Create courses, upload resources and MCQs in bulk, and assign courses to departments." />
      <div className="stagger-children grid gap-4 md:grid-cols-2">
        {!courses?.length && <Empty>No courses yet. Run the first-time setup to load the NSCT course, or create one.</Empty>}
        {(courses ?? []).map((c) => (
          <Link key={c.id} href={`/admin/courses/${c.id}`} className="card card-hover hover:border-brand-500">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-brand-600">{c.code}</span>
              {c.is_published ? <Badge tone="green">Published</Badge> : <Badge>Hidden</Badge>}
            </div>
            <div className="mt-1 font-semibold text-slate-900">{c.title}</div>
            <p className="mt-1 line-clamp-2 text-sm text-slate-500">{c.description}</p>
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
              <span>{n(c.course_sections)} sections</span>
              <span>{qCount.get(c.id) ?? 0} questions</span>
              <span>{n(c.resources)} resources</span>
              <span>{aCount.get(c.id) ?? 0} departments</span>
            </div>
          </Link>
        ))}
      </div>
      <Card title="Create a course">
        <ActionForm action={createCourse} className="space-y-3" submitLabel="Create course">
          <div className="grid gap-3 md:grid-cols-3">
            <div><label className="label">Code</label><input name="code" className="input" required placeholder="CS-101" /></div>
            <div className="md:col-span-2"><label className="label">Title</label><input name="title" className="input" required /></div>
          </div>
          <div><label className="label">Description</label><textarea name="description" rows={3} className="input" /></div>
        </ActionForm>
      </Card>
    </div>
  );
}
