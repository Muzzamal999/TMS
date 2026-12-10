import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { BackLink, Badge, Card, PageHeader, fmtDate } from '@/components/ui';
import { PROMPT_LEVELS, PROMPT_RUBRIC, band } from '@/data/nsct/prompt-tasks';
import { GradeForm } from './GradeForm';

export default async function PromptSubmission({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireRole();
  const db = await createClient();
  const { data: s } = await db.from('prompt_submissions')
    .select('id, student_id, text, word_count, started_at, submitted_at, self_scores, scores, total_marks, feedback, graded_at, prompt_tasks(title, scenario), profiles!prompt_submissions_student_id_fkey(full_name, email, roll_no, department_id)')
    .eq('id', id).maybeSingle();
  if (!s) notFound();
  const task = s.prompt_tasks as unknown as { title: string; scenario: string };
  const student = s.profiles as unknown as { full_name: string; email: string; roll_no: string | null; department_id: string | null };
  const canGrade = !!s.submitted_at && (me.role === 'super_admin' || (me.role === 'focal_person' && me.department_id === student.department_id));
  const self = s.self_scores as Record<string, number> | null;
  const scores = s.scores as Record<string, number> | null;
  const mins = s.submitted_at ? Math.max(1, Math.round((new Date(s.submitted_at).getTime() - new Date(s.started_at).getTime()) / 60000)) : null;

  return (
    <div className="space-y-6">
      <BackLink href={me.role === 'student' ? '/student/prompt-writing' : '/grading'}>{me.role === 'student' ? 'Prompt writing' : 'Grading'}</BackLink>
      <PageHeader title={task.title}
        subtitle={<>{me.role !== 'student' && <>{student.full_name}{student.roll_no ? ` (${student.roll_no})` : ''} · </>}
          {s.submitted_at ? `Submitted ${fmtDate(s.submitted_at, true)} · ${mins} min` : 'Draft (not submitted)'} · {s.word_count} words</>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Card title="Prompt"><pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800">{s.text || '(empty)'}</pre></Card>
          <details className="card"><summary className="cursor-pointer font-semibold">Scenario</summary><p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">{task.scenario}</p></details>
        </div>
        <div className="space-y-4">
          <Card title="Result">
            {s.graded_at ? (
              <div className="space-y-3">
                <div className="text-3xl font-semibold">{Number(s.total_marks).toFixed(0)}<span className="text-base text-slate-400">/100</span></div>
                <Badge tone={Number(s.total_marks) >= 65 ? 'green' : Number(s.total_marks) >= 50 ? 'amber' : 'red'}>{band(Number(s.total_marks))}</Badge>
                <ScoreTable levels={scores} self={self} />
                {s.feedback && <p className="rounded-md bg-slate-50 p-3 text-sm"><b>Feedback: </b>{s.feedback}</p>}
              </div>
            ) : (
              <div className="space-y-3 text-sm text-slate-600">
                <p>{s.submitted_at ? 'Waiting for your focal person or the admin to grade this prompt.' : 'Not submitted yet.'}</p>
                {self && <ScoreTable levels={null} self={self} />}
              </div>
            )}
          </Card>
          {canGrade && <Card title={s.graded_at ? 'Re-grade' : 'Grade this prompt'}><GradeForm id={s.id} initial={scores} feedback={s.feedback ?? ''} /></Card>}
        </div>
      </div>
    </div>
  );
}

function ScoreTable({ levels, self }: { levels: Record<string, number> | null; self: Record<string, number> | null }) {
  return (
    <table className="table">
      <thead><tr><th>Criterion</th>{levels && <th className="text-right">Grade</th>}{self && <th className="text-right">Self</th>}</tr></thead>
      <tbody>
        {PROMPT_RUBRIC.map((c, i) => (
          <tr key={c.key}>
            <td className="text-xs">C{i + 1}. {c.name} <span className="text-slate-400">({c.weight})</span></td>
            {levels && <td className="text-right text-xs">{PROMPT_LEVELS[levels[c.key]] ?? '–'}<div className="text-slate-400">{((c.weight * (levels[c.key] ?? 0)) / 4).toFixed(1)} marks</div></td>}
            {self && <td className="text-right text-xs">{self[c.key] ?? '–'}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
