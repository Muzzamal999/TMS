import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { BackLink, Card, DifficultyBadge, CognitiveBadge, Empty } from '@/components/ui';
import { ConfirmButton } from '@/components/forms/ConfirmButton';
import { deleteTopic } from '@/app/actions/teacher';
import { QuestionEditor, NewQuestionForm, TeacherQuestionImport } from '@/components/teacher/TeacherWidgets';

export default async function TopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireRole('teacher');
  const db = await createClient();
  const { data: topic } = await db.from('topics').select('id, name, description, section_id').eq('id', id).maybeSingle();
  if (!topic || topic.section_id !== me.course_section_id) notFound();
  // The answer key columns are not readable through the user API (hidden from students by a
  // column-level grant); after the ownership check above, use the service client to read them,
  // same pattern as admin/courses/[id]/questions/page.tsx.
  const admin = createAdminClient();
  const { data: questions } = await admin
    .from('questions')
    .select('id, question, options, correct_index, difficulty, cognitive_level, explanation')
    .eq('topic_id', id)
    .order('created_at');

  return (
    <div className="space-y-6">
      <BackLink href="/teacher">My subject</BackLink>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{topic.name}</h1>
          {topic.description && <p className="mt-1 text-sm text-slate-500">{topic.description}</p>}
        </div>
        <ConfirmButton label="Delete topic" confirmLabel="Delete with all its questions?" onConfirm={deleteTopic.bind(null, id)} />
      </div>
      <Card title={`Questions (${questions?.length ?? 0})`}>
        {!questions?.length ? <Empty>No questions yet. Add one below or bulk-import a spreadsheet.</Empty> : (
          <ul className="stagger-children space-y-2">
            {questions.map((q) => (
              <li key={q.id}>
                <div className="mb-1 flex items-center gap-2">
                  <DifficultyBadge d={q.difficulty} />
                  <CognitiveBadge l={q.cognitive_level} />
                </div>
                <QuestionEditor topicId={id} q={q} />
              </li>
            ))}
          </ul>
        )}
      </Card>
      <NewQuestionForm topicId={id} />
      <Card title="Bulk import"><TeacherQuestionImport /></Card>
    </div>
  );
}
