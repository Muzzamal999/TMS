import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Badge, Card, Empty, PageHeader, fmtDate } from '@/components/ui';
import { band } from '@/data/nsct/prompt-tasks';

export default async function Grading({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const me = await requireRole('super_admin', 'focal_person');
  const { show = 'pending' } = await searchParams;
  const db = await createClient();
  // RLS limits rows to the focal person's department (admin sees all)
  const cols: string = 'id, word_count, submitted_at, total_marks, graded_at, prompt_tasks(title), profiles!prompt_submissions_student_id_fkey(full_name, roll_no, department_id, departments(name))';
  const base = () => db.from('prompt_submissions').select(cols).not('submitted_at', 'is', null);
  const { data: raw } = show === 'graded'
    ? await base().not('graded_at', 'is', null).order('graded_at', { ascending: false }).limit(300)
    : await base().is('graded_at', null).order('submitted_at').limit(300);
  const data = (raw ?? []) as unknown as { id: string; word_count: number; submitted_at: string; total_marks: number | null; graded_at: string | null; prompt_tasks: unknown; profiles: unknown }[];
  return (
    <div className="space-y-6">
      <PageHeader title="Part B grading" subtitle={me.role === 'focal_person' ? 'Prompt-writing submissions from your department.' : 'Prompt-writing submissions from all departments.'} />
      <div className="flex gap-2">
        <Link href="/grading" className={show !== 'graded' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}>Awaiting grading</Link>
        <Link href="/grading?show=graded" className={show === 'graded' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}>Graded</Link>
      </div>
      <Card>
        {!data?.length ? <Empty>{show === 'graded' ? 'Nothing graded yet.' : 'No submissions are waiting. 🎉'}</Empty> : (
          <table className="table">
            <thead><tr><th>Submitted</th><th>Student</th><th>Task</th><th className="text-right">Words</th><th>Result</th><th></th></tr></thead>
            <tbody>
              {data.map((s) => {
                const p = s.profiles as unknown as { full_name: string; roll_no: string | null; departments: { name: string } | null };
                return (
                  <tr key={s.id}>
                    <td className="whitespace-nowrap text-xs">{fmtDate(s.submitted_at, true)}</td>
                    <td>{p.full_name}<div className="text-xs text-slate-400">{p.roll_no}{me.role === 'super_admin' && p.departments ? ` · ${p.departments.name}` : ''}</div></td>
                    <td className="text-sm">{(s.prompt_tasks as unknown as { title: string }).title}</td>
                    <td className="text-right">{s.word_count}</td>
                    <td>{s.graded_at ? <><b>{Number(s.total_marks).toFixed(0)}</b> <Badge>{band(Number(s.total_marks))}</Badge></> : <Badge tone="amber">Pending</Badge>}</td>
                    <td className="text-right"><Link className="link text-sm" href={`/prompt-submissions/${s.id}`}>{s.graded_at ? 'View' : 'Grade →'}</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
