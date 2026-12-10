import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Badge, Card, Empty, PageHeader } from '@/components/ui';
import { PromptRubric } from '@/components/PromptRubric';
import { PromptResults } from '@/components/PromptResults';
import { startPrompt } from '@/app/actions/prompts';

export default async function PromptWriting() {
  const me = await requireRole('student');
  const db = await createClient();
  const [{ data: tasks }, { data: mine }] = await Promise.all([
    db.from('prompt_tasks').select('id, title, scenario, time_limit_minutes, courses(code)').order('sort_order'),
    db.from('prompt_submissions').select('task_id, submitted_at').eq('student_id', me.id),
  ]);
  const drafts = new Set((mine ?? []).filter((m) => !m.submitted_at).map((m) => m.task_id));
  const doneCount = new Map<string, number>();
  for (const m of mine ?? []) if (m.submitted_at) doneCount.set(m.task_id, (doneCount.get(m.task_id) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <PageHeader title="Part B: prompt writing" subtitle="The NSCT's second part: 30 minutes to write one 300–600 word prompt for an AI assistant. Your prompt is marked, not the AI's answer." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {!tasks?.length && <Empty>No prompt-writing tasks are available for your courses yet.</Empty>}
          {(tasks ?? []).map((t) => (
            <Card key={t.id}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-slate-900">{t.title}</h2>
                <span className="flex gap-1">
                  {drafts.has(t.id) && <Badge tone="amber">Draft in progress</Badge>}
                  {doneCount.get(t.id) ? <Badge tone="green">Submitted {doneCount.get(t.id)}×</Badge> : null}
                </span>
              </div>
              <p className="line-clamp-3 whitespace-pre-wrap text-sm text-slate-600">{t.scenario.split('\n\n')[0]}</p>
              <form action={startPrompt.bind(null, t.id)} className="mt-3">
                <button className="btn-primary btn-sm">{drafts.has(t.id) ? 'Continue writing' : `Start (${t.time_limit_minutes}-minute timer)`}</button>
              </form>
            </Card>
          ))}
        </div>
        <Card title="How it is marked" className="h-fit"><PromptRubric /></Card>
      </div>
      <Card title="My submissions"><PromptResults studentId={me.id} linkBase="/prompt-submissions" /></Card>
    </div>
  );
}
