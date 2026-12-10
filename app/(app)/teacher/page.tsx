import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, Empty, PageHeader, Notice } from '@/components/ui';
import { CreateTopicForm } from '@/components/teacher/TeacherWidgets';

export default async function TeacherHome() {
  const me = await requireRole('teacher');
  if (!me.course_section_id) {
    return (
      <div className="space-y-6">
        <PageHeader title="My subject" />
        <Notice tone="warn">Your account is not yet assigned to a subject. Ask your department focal person to assign you to one.</Notice>
      </div>
    );
  }
  const db = await createClient();
  const [{ data: section }, { data: topics }, { data: counts }] = await Promise.all([
    db.from('course_sections').select('id, name, courses(title, department_id, departments!courses_department_id_fkey(name))').eq('id', me.course_section_id).single(),
    db.from('topics').select('id, name, description').eq('section_id', me.course_section_id).order('name'),
    db.from('v_question_counts').select('section_id, difficulty, questions').eq('section_id', me.course_section_id),
  ]);
  const course = section?.courses as unknown as { title: string; departments: { name: string } | null } | null;
  const totalQuestions = (counts ?? []).reduce((sum, c) => sum + c.questions, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={section?.name ?? 'My subject'}
        subtitle={course ? `${course.title}${course.departments ? ` · ${course.departments.name}` : ''}` : undefined}
      />
      <Card title="Create a topic">
        <CreateTopicForm />
      </Card>
      <Card title={`Topics (${topics?.length ?? 0}) · ${totalQuestions} questions total`}>
        {!topics?.length ? <Empty>No topics yet. Create one above, then add questions to it.</Empty> : (
          <ul className="stagger-children space-y-2">
            {topics.map((t) => (
              <li key={t.id}>
                <Link href={`/teacher/topics/${t.id}`} className="card card-hover flex items-center justify-between gap-2 hover:border-brand-500">
                  <div>
                    <div className="font-semibold text-slate-900">{t.name}</div>
                    {t.description && <div className="text-sm text-slate-500">{t.description}</div>}
                  </div>
                  <span className="link text-sm">Open →</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
