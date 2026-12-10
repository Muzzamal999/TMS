import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { BackLink, Card, Empty, PageHeader } from '@/components/ui';
import { ActionForm } from '@/components/forms/ActionForm';
import { ConfirmButton } from '@/components/forms/ConfirmButton';
import { createDeptSection, deleteDeptSection } from '@/app/actions/dept-courses';
import { createTeacher } from '@/app/actions/users';
import { CreateAccountForm } from '@/components/CreateAccountForm';

export default async function DeptCourseDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireRole('dept_focal');
  const db = await createClient();
  const { data: course } = await db.from('courses').select('id, code, title, description, department_id').eq('id', id).maybeSingle();
  if (!course || course.department_id !== me.department_id) notFound();
  const { data: sections } = await db
    .from('course_sections')
    .select('id, name, description, sort_order')
    .eq('course_id', id)
    .order('sort_order');
  const sectionIds = (sections ?? []).map((s) => s.id);
  const { data: teachers } = sectionIds.length
    ? await db.from('profiles').select('id, full_name, email, course_section_id').in('course_section_id', sectionIds)
    : { data: [] };
  const teacherBySection = new Map((teachers ?? []).map((t) => [t.course_section_id, t]));

  return (
    <div className="space-y-6">
      <BackLink href="/focal/courses">Department courses</BackLink>
      <PageHeader title={course.title} subtitle={course.code} />
      <Card title={`Subjects (${sections?.length ?? 0})`}>
        {!sections?.length ? <Empty>No subjects yet. Create one below.</Empty> : (
          <ul className="stagger-children space-y-3">
            {sections.map((s) => {
              const t = teacherBySection.get(s.id);
              return (
                <li key={s.id} className="card">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">{s.name}</div>
                      {s.description && <div className="text-sm text-slate-500">{s.description}</div>}
                    </div>
                    <ConfirmButton label="Delete" onConfirm={deleteDeptSection.bind(null, s.id, id)} />
                  </div>
                  {t ? (
                    <p className="text-sm text-slate-600">Teacher: <b>{t.full_name}</b> · {t.email}</p>
                  ) : (
                    <CreateAccountForm scopeId={s.id} action={createTeacher} roleLabel="Teacher" buttonLabel="Register teacher" extraXlsxFields={{ Subject: s.name }} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card title="Add a subject">
        <ActionForm action={createDeptSection} className="space-y-3" submitLabel="Add subject">
          <input type="hidden" name="course_id" value={id} />
          <div><label className="label">Subject name</label><input name="name" className="input" required placeholder="e.g. Database Systems" /></div>
          <div><label className="label">Description</label><textarea name="description" rows={2} className="input" /></div>
        </ActionForm>
      </Card>
    </div>
  );
}
