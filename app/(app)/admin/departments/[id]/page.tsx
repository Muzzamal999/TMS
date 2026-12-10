import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { BackLink, Card, Empty, PageHeader, Stat, ScoreBadge } from '@/components/ui';
import { StudentTable } from '@/components/StudentTable';
import { StudentActions } from '@/components/StudentActions';
import { RegisterStudents } from '@/components/RegisterStudents';
import { SectionMatrix } from '@/components/SectionMatrix';
import { ConfirmButton } from '@/components/forms/ConfirmButton';
import { deleteDepartment } from '@/app/actions/admin';
import { PROGRAMS } from '@/data/nsct/sections';
import type { DepartmentSummary, SectionStat, StudentSummary } from '@/lib/types';
import { CourseAssignments, DepartmentEditor, FocalPersonForm } from './Widgets';

export default async function DepartmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole('super_admin');
  const db = await createClient();
  const { data: dept } = await db.from('departments').select('id, name, code, program, universities(name)').eq('id', id).maybeSingle();
  if (!dept) notFound();
  const uniName = (dept.universities as unknown as { name: string } | null)?.name ?? '';
  const [{ data: focal }, { data: students }, { data: summary }, { data: courses }, { data: assigned }, { data: stats }] = await Promise.all([
    db.from('profiles').select('id, full_name, email').eq('role', 'focal_person').eq('department_id', id),
    db.from('v_student_summary').select('*').eq('department_id', id).order('full_name'),
    db.from('v_department_summary').select('*').eq('department_id', id).maybeSingle(),
    db.from('courses').select('id, code, title').order('code'),
    db.from('course_departments').select('course_id').eq('department_id', id),
    db.from('v_department_section_stats').select('*').eq('department_id', id),
  ]);
  const s = summary as DepartmentSummary | null;
  const assignedSet = new Set((assigned ?? []).map((a) => a.course_id));
  const st = (stats ?? []) as SectionStat[];

  return (
    <div className="space-y-6">
      <BackLink href="/admin/institutions">Universities & departments</BackLink>
      <PageHeader title={dept.name} subtitle={`${uniName}${dept.program ? ` · ${dept.program}` : ''}`}
        actions={<ConfirmButton label="Delete department" onConfirm={deleteDepartment.bind(null, id)} />} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Students" value={s?.students ?? 0} />
        <Stat label="Active students" value={s?.active_students ?? 0} />
        <Stat label="Tests submitted" value={s?.attempts ?? 0} />
        <Stat label="Average score" value={<ScoreBadge score={s?.avg_score} />} />
      </div>
      <Card title="Department details">
        <DepartmentEditor id={id} name={dept.name} code={dept.code ?? ''} program={dept.program ?? ''} programs={PROGRAMS} />
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Focal person(s)">
          {focal?.length ? (
            <ul className="mb-4 space-y-2">
              {focal.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-2 text-sm">
                  <span><b>{f.full_name}</b> · {f.email}</span>
                  <StudentActions id={f.id} name={f.full_name} />
                </li>
              ))}
            </ul>
          ) : <p className="mb-4 text-sm text-slate-500">No focal person yet.</p>}
          <FocalPersonForm departmentId={id} departmentName={dept.name} universityName={uniName} />
        </Card>
        <Card title="Courses for this department">
          <p className="mb-3 text-sm text-slate-500">Every student in the department sees the ticked courses.</p>
          <CourseAssignments departmentId={id} courses={(courses ?? []).map((c) => ({ ...c, assigned: assignedSet.has(c.id) }))} />
        </Card>
      </div>
      <Card><RegisterStudents departmentId={id} departmentName={dept.name} /></Card>
      <Card title="Department accuracy by section"><SectionMatrix stats={st} /></Card>
      <Card title={`Students (${students?.length ?? 0})`}>
        {students?.length ? <StudentTable rows={students as StudentSummary[]} manage /> : <Empty>No students yet. Use bulk registration above.</Empty>}
      </Card>
    </div>
  );
}
