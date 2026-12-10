import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getMyDepartment } from '@/lib/focal';
import { Card, Empty, Notice, PageHeader, ScoreBadge, Stat, fmtDate } from '@/components/ui';
import { SectionMatrix } from '@/components/SectionMatrix';
import { WeakTopics } from '@/components/WeakTopics';
import type { DepartmentSummary, SectionStat, StudentSummary } from '@/lib/types';

export default async function FocalHome() {
  const me = await requireRole('dept_focal');
  const dept = await getMyDepartment(me.department_id);
  if (!dept) return <Notice tone="warn">Your account is not linked to a department. Please contact the super admin.</Notice>;
  const db = await createClient();
  const [{ data: summary }, { data: students }, { data: stats }, { data: courses }, { data: topics }, pending, submittedPrompts] = await Promise.all([
    db.from('v_department_summary').select('*').eq('department_id', dept.id).maybeSingle(),
    db.from('v_student_summary').select('*').eq('department_id', dept.id),
    db.from('v_department_section_stats').select('*').eq('department_id', dept.id),
    db.from('courses').select('id, code, title'),
    db.from('v_department_topic_stats').select('section_name, topic, answered, correct').eq('department_id', dept.id),
    db.from('prompt_submissions').select('id', { count: 'exact', head: true }).not('submitted_at', 'is', null).is('graded_at', null),
    db.from('prompt_submissions').select('id', { count: 'exact', head: true }).not('submitted_at', 'is', null),
  ]);
  const s = summary as DepartmentSummary | null;
  const list = (students ?? []) as StudentSummary[];
  const ranked = list.filter((x) => x.avg_score != null).sort((a, b) => Number(b.avg_score) - Number(a.avg_score));
  const inactive = list.filter((x) => !x.last_active || Date.now() - new Date(x.last_active).getTime() > 7 * 86400_000);
  const weekAgo = Date.now() - 7 * 86400_000;
  const activeWeek = list.filter((x) => x.last_active && new Date(x.last_active).getTime() > weekAgo).length;

  return (
    <div className="space-y-6">
      <PageHeader title={dept.name} subtitle={`${dept.university}${dept.program ? ` · ${dept.program}` : ''}`}
        actions={<Link href="/focal/register" className="btn-primary">Register students</Link>} />
      <div className="stagger-children grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Students" value={s?.students ?? 0} />
        <Stat label="Ever active" value={s?.active_students ?? 0} />
        <Stat label="Active this week" value={activeWeek} />
        <Stat label="Tests submitted" value={s?.attempts ?? 0} />
        <Stat label="Average score" value={<ScoreBadge score={s?.avg_score} />} />
      </div>
      <Card title="Courses available to your students" actions={<Link href="/focal/courses" className="link text-sm">Manage department courses →</Link>}>
        {courses?.length ? <ul className="list-disc pl-5 text-sm">{courses.map((c) => <li key={c.id}><b>{c.code}</b> {c.title}</li>)}</ul>
          : <Empty>No course is assigned to your department yet. Ask the super admin to assign the NSCT course, or create your own below.</Empty>}
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Department's weakest topics"><WeakTopics rows={topics ?? []} min={5} /></Card>
        <Card title="Part B: prompt writing" actions={<Link href="/grading" className="link text-sm">Open grading</Link>}>
          <div className="grid grid-cols-2 gap-4">
            <div><div className="text-2xl font-semibold">{submittedPrompts.count ?? 0}</div><div className="text-xs text-slate-500">prompts submitted</div></div>
            <div><div className={`text-2xl font-semibold ${(pending.count ?? 0) > 0 ? 'text-amber-600' : ''}`}>{pending.count ?? 0}</div><div className="text-xs text-slate-500">awaiting your grading</div></div>
          </div>
        </Card>
      </div>
      <Card title="Department accuracy by section and difficulty">
        <SectionMatrix stats={(stats ?? []) as SectionStat[]} />
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Top performers">
          {!ranked.length ? <Empty>No results yet.</Empty> : (
            <ol className="space-y-2 text-sm">
              {ranked.slice(0, 10).map((x, i) => (
                <li key={x.student_id} className="flex items-center justify-between gap-2">
                  <span>{i + 1}. <Link className="link" href={`/students/${x.student_id}`}>{x.full_name}</Link> <span className="text-xs text-slate-400">{x.roll_no}</span></span>
                  <span className="text-xs text-slate-500">{x.attempts} tests <ScoreBadge score={x.avg_score} /></span>
                </li>
              ))}
            </ol>
          )}
        </Card>
        <Card title={`Inactive for 7+ days (${inactive.length})`}>
          {!inactive.length ? <Empty>Everyone has practised this week.</Empty> : (
            <ul className="max-h-80 space-y-1 overflow-y-auto text-sm">
              {inactive.slice(0, 100).map((x) => (
                <li key={x.student_id} className="flex justify-between gap-2">
                  <Link className="link" href={`/students/${x.student_id}`}>{x.full_name || x.email}</Link>
                  <span className="text-xs text-slate-500">{x.last_active ? `last ${fmtDate(x.last_active)}` : 'never started'}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
