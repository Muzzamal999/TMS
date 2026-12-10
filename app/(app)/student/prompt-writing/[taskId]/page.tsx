import { notFound, redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { BackLink, Card } from '@/components/ui';
import { PromptRubric } from '@/components/PromptRubric';
import { PromptEditor } from './PromptEditor';

export default async function WritePrompt({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await params;
  const me = await requireRole('student');
  const db = await createClient();
  const { data: task } = await db.from('prompt_tasks').select('id, title, scenario, time_limit_minutes').eq('id', taskId).maybeSingle();
  if (!task) notFound();
  const { data: draft } = await db.from('prompt_submissions').select('id, text, started_at')
    .eq('task_id', taskId).eq('student_id', me.id).is('submitted_at', null).maybeSingle();
  if (!draft) redirect('/student/prompt-writing');
  const deadline = new Date(draft.started_at).getTime() + task.time_limit_minutes * 60_000;
  return (
    <div className="space-y-4">
      <BackLink href="/student/prompt-writing">Prompt-writing tasks</BackLink>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card title={task.title}><p className="whitespace-pre-wrap text-sm text-slate-700">{task.scenario}</p></Card>
          <PromptEditor id={draft.id} initialText={draft.text} deadline={deadline} />
        </div>
        <Card title="Rubric" className="h-fit lg:sticky lg:top-4"><PromptRubric /></Card>
      </div>
    </div>
  );
}
