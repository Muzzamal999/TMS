import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, Empty, Notice, PageHeader, ScoreBadge, Stat } from '@/components/ui';
import { createDeptFocal } from '@/app/actions/users';
import { CreateAccountForm } from '@/components/CreateAccountForm';
import type { DepartmentSummary } from '@/lib/types';

export default async function HodHome() {
  const me = await requireRole('hod');
  if (!me.department_id) return <Notice tone="warn">Your account is not linked to a department. Please contact the university focal person.</Notice>;
  const db = await createClient();
  const [{ data: dept }, { data: summary }, { data: deptFocals }, { data: teachers }] = await Promise.all([
    db.from('departments').select('id, name, code, program, universities(name)').eq('id', me.department_id).single(),
    db.from('v_department_summary').select('*').eq('department_id', me.department_id).maybeSingle(),
    db.from('profiles').select('id, full_name, email').eq('role', 'dept_focal').eq('department_id', me.department_id),
    db.from('profiles')
      .select('id, full_name, email, course_sections!inner(name, courses!inner(title, department_id))')
      .eq('role', 'teacher')
      .eq('course_sections.courses.department_id', me.department_id),
  ]);
  const uniName = (dept?.universities as unknown as { name: string } | null)?.name ?? '';
  const s = summary as DepartmentSummary | null;

  return (
    <div className="space-y-6">
      <PageHeader title={dept?.name ?? 'Department overview'} subtitle={`${uniName}${dept?.program ? ` · ${dept.program}` : ''}`} />
      <div className="stagger-children grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Students" value={s?.students ?? 0} />
        <Stat label="Tests submitted" value={s?.attempts ?? 0} />
        <Stat label="Average score" value={<ScoreBadge score={s?.avg_score} />} />
        <Stat label="Department focal person(s)" value={deptFocals?.length ?? 0} />
      </div>
      <Card title="Department focal person(s)">
        {deptFocals?.length ? (
          <ul className="mb-4 space-y-2">
            {deptFocals.map((f) => (
              <li key={f.id} className="rounded-lg border border-slate-200 p-2 text-sm"><b>{f.full_name}</b> · {f.email}</li>
            ))}
          </ul>
        ) : <p className="mb-3 text-sm text-slate-500">No department focal person yet. They will register students and teachers, and grade Part B.</p>}
        <CreateAccountForm scopeId={me.department_id} action={createDeptFocal} roleLabel="Department focal person" buttonLabel="Create account" extraXlsxFields={{ Department: dept?.name ?? '' }} />
      </Card>
      <Card title={`Teachers (${teachers?.length ?? 0})`}>
        {!teachers?.length ? <Empty>No teachers yet. Your department focal person registers teachers per subject from the department&apos;s courses.</Empty> : (
          <ul className="space-y-2 text-sm">
            {teachers.map((t) => {
              const cs = t.course_sections as unknown as { name: string; courses: { title: string } | null } | null;
              return (
                <li key={t.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-2">
                  <span><b>{t.full_name}</b> · {t.email}</span>
                  {cs && <span className="text-xs text-slate-500">{cs.name} · {cs.courses?.title}</span>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
