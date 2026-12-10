import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Badge, Empty, fmtDate } from '@/components/ui';
import { band } from '@/data/nsct/prompt-tasks';

/** Part B prompt-writing submissions of one student. */
export async function PromptResults({ studentId, linkBase }: { studentId: string; linkBase: string }) {
  const db = await createClient();
  const { data } = await db.from('prompt_submissions')
    .select('id, word_count, submitted_at, total_marks, graded_at, prompt_tasks(title)')
    .eq('student_id', studentId).not('submitted_at', 'is', null).order('submitted_at', { ascending: false }).limit(50);
  if (!data?.length) return <Empty>No Part B prompts submitted yet.</Empty>;
  return (
    <table className="table">
      <thead><tr><th>Submitted</th><th>Task</th><th className="text-right">Words</th><th>Result</th><th></th></tr></thead>
      <tbody>
        {data.map((s) => (
          <tr key={s.id}>
            <td className="whitespace-nowrap text-xs">{fmtDate(s.submitted_at, true)}</td>
            <td className="text-sm">{(s.prompt_tasks as unknown as { title: string } | null)?.title}</td>
            <td className="text-right">{s.word_count}</td>
            <td>{s.graded_at
              ? <><b>{Number(s.total_marks).toFixed(0)}/100</b> <Badge tone={Number(s.total_marks) >= 65 ? 'green' : Number(s.total_marks) >= 50 ? 'amber' : 'red'}>{band(Number(s.total_marks))}</Badge></>
              : <Badge>Awaiting grading</Badge>}</td>
            <td className="text-right"><Link className="link text-sm" href={`${linkBase}/${s.id}`}>Open</Link></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
