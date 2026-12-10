import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, Empty, PageHeader, ScoreBadge, Stat, fmtDate, Notice } from '@/components/ui';
import { SectionMatrix } from '@/components/SectionMatrix';
import { AttemptList, type AttemptRow } from '@/components/AttemptList';
import { ExportButton } from '@/components/ExportButton';
import type { DepartmentSummary, SectionStat } from '@/lib/types';

export default async function AdminHome() {
  await requireRole('super_admin');
  const db = await createClient();
  const head = { count: 'exact' as const, head: true };
  const [uni, dept, students, focal, questions, attempts, prompts, promptsPending, { data: depts }, { data: recent }, { data: secStats }, { data: courses }] = await Promise.all([
    db.from('universities').select('id', head),
    db.from('departments').select('id', head),
    db.from('profiles').select('id', head).eq('role', 'student'),
    db.from('profiles').select('id', head).eq('role', 'dept_focal'),
    db.from('questions').select('id', head),
    db.from('attempts').select('id', head).not('submitted_at', 'is', null),
    db.from('prompt_submissions').select('id', head).not('submitted_at', 'is', null),
    db.from('prompt_submissions').select('id', head).not('submitted_at', 'is', null).is('graded_at', null),
    db.from('v_department_summary').select('*').order('university_name').order('department_name'),
    db.from('attempts').select('id, mode, difficulty, total, correct, score, started_at, submitted_at, courses(title), course_sections(name), profiles(full_name, email)')
      .not('submitted_at', 'is', null).order('submitted_at', { ascending: false }).limit(10),
    db.from('v_department_section_stats').select('*'),
    db.from('courses').select('id, title'),
  ]);
  const d = (depts ?? []) as DepartmentSummary[];
  const stats = (secStats ?? []) as (SectionStat & { students: number })[];
  const courseIds = [...new Set(stats.map((s) => s.course_id))];

  return (
    <div className="space-y-6">
      <PageHeader title="Admin overview" subtitle="Everything across all universities and departments." />
      {(uni.count ?? 0) === 0 && (
        <Notice>Start here: <Link className="font-semibold underline" href="/admin/institutions">register a university and its departments</Link>, add a focal person for each department, then assign the NSCT course to departments from <Link className="font-semibold underline" href="/admin/courses">Courses</Link>.</Notice>
      )}
      <div className="stagger-children grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">
        <Stat label="Universities" value={uni.count ?? 0} />
        <Stat label="Departments" value={dept.count ?? 0} />
        <Stat label="Focal persons" value={focal.count ?? 0} />
        <Stat label="Students" value={students.count ?? 0} />
        <Stat label="Questions" value={questions.count ?? 0} />
        <Stat label="Tests submitted" value={attempts.count ?? 0} />
        <Stat
          label="Part B prompts"
          value={<Link href="/grading" className="hover:underline">{prompts.count ?? 0}</Link>}
          hint={`${promptsPending.count ?? 0} awaiting grading`}
          pulse={(promptsPending.count ?? 0) > 0}
        />
      </div>
      <Card title="Departments" actions={<ExportButton filename="departments.xlsx" rows={d.map((x) => ({ University: x.university_name, Department: x.department_name, Programme: x.program ?? '', Students: x.students, 'Active students': x.active_students, Tests: x.attempts, 'Average %': x.avg_score ?? '', 'Last active': x.last_active ?? '' }))} />}>
        {!d.length ? <Empty>No departments yet.</Empty> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Department</th><th>University</th><th className="text-right">Students</th><th className="text-right">Active</th><th className="text-right">Tests</th><th className="text-center">Avg score</th><th>Last active</th></tr></thead>
              <tbody>
                {d.map((x) => (
                  <tr key={x.department_id}>
                    <td><Link className="link font-medium" href={`/admin/departments/${x.department_id}`}>{x.department_name}</Link>{x.program && <div className="text-xs text-slate-400">{x.program}</div>}</td>
                    <td className="text-sm">{x.university_name}</td>
                    <td className="text-right">{x.students}</td>
                    <td className="text-right">{x.active_students}</td>
                    <td className="text-right">{x.attempts}</td>
                    <td className="text-center"><ScoreBadge score={x.avg_score} /></td>
                    <td className="text-xs">{fmtDate(x.last_active)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {courseIds.map((cid) => (
        <Card key={cid} title={`All students: accuracy by section · ${(courses ?? []).find((c) => c.id === cid)?.title ?? ''}`}>
          <SectionMatrix stats={stats.filter((s) => s.course_id === cid).map((s) => ({ ...s }))} />
        </Card>
      ))}
      <Card title="Latest submitted tests">
        <RecentWithNames rows={(recent ?? []) as unknown as (AttemptRow & { profiles: { full_name: string; email: string } })[]} />
      </Card>
    </div>
  );
}

function RecentWithNames({ rows }: { rows: (AttemptRow & { profiles: { full_name: string; email: string } })[] }) {
  if (!rows.length) return <Empty>No tests submitted yet.</Empty>;
  return (
    <AttemptList attempts={rows.map((r) => ({ ...r, courses: { title: `${r.profiles?.full_name || r.profiles?.email} · ${r.courses?.title ?? ''}` } }))} />
  );
}
