import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { BackLink, Card, Empty, PageHeader } from '@/components/ui';
import { QuestionCard } from './QuestionCard';

const PAGE = 25;

export default async function QuestionBrowser({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  await requireRole('super_admin');
  const db = await createClient();
  const { data: sections } = await db.from('course_sections').select('id, name').eq('course_id', id).order('sort_order');
  // the answer key column is not readable through the user API, so (after the role check above) use the service client
  const admin = createAdminClient();
  const page = Math.max(1, Number(sp.page ?? 1));
  let q = admin.from('questions').select('id, topic, difficulty, question, options, correct_index, explanation, section_id', { count: 'exact' }).eq('course_id', id);
  if (sp.section) q = q.eq('section_id', sp.section);
  if (sp.difficulty) q = q.eq('difficulty', sp.difficulty);
  if (sp.q) q = q.ilike('question', `%${sp.q}%`);
  const { data, count } = await q.order('created_at').range((page - 1) * PAGE, page * PAGE - 1);

  // usage stats: how often answered correctly
  const ids = (data ?? []).map((x) => x.id);
  const { data: usage } = ids.length ? await admin.from('attempt_answers').select('question_id, is_correct').in('question_id', ids).not('is_correct', 'is', null) : { data: [] };
  const use = new Map<string, { a: number; c: number }>();
  for (const u of usage ?? []) { const e = use.get(u.question_id) ?? { a: 0, c: 0 }; e.a++; if (u.is_correct) e.c++; use.set(u.question_id, e); }

  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const qs = (p: number) => new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v)) as Record<string, string>, page: String(p) }).toString();
  const secName = new Map((sections ?? []).map((s) => [s.id, s.name]));

  return (
    <div className="space-y-6">
      <BackLink href={`/admin/courses/${id}`}>Course</BackLink>
      <PageHeader title="Question bank" subtitle={`${count ?? 0} question(s) match`} />
      <Card>
        <form className="grid gap-3 md:grid-cols-4">
          <select name="section" defaultValue={sp.section ?? ''} className="input">
            <option value="">All sections</option>
            {(sections ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select name="difficulty" defaultValue={sp.difficulty ?? ''} className="input">
            <option value="">All levels</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select>
          <input name="q" defaultValue={sp.q} placeholder="Search question text" className="input" />
          <button className="btn-primary">Filter</button>
        </form>
      </Card>
      {!data?.length ? <Empty>No questions found.</Empty> : data.map((x, i) => (
        <QuestionCard key={x.id} courseId={id} n={(page - 1) * PAGE + i + 1} sectionName={secName.get(x.section_id) ?? ''}
          q={{ ...x, options: x.options as string[] }} usage={use.get(x.id)} />
      ))}
      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          {page > 1 ? <Link className="link" href={`?${qs(page - 1)}`}>← Previous</Link> : <span />}
          <span className="text-slate-500">Page {page} of {pages}</span>
          {page < pages ? <Link className="link" href={`?${qs(page + 1)}`}>Next →</Link> : <span />}
        </div>
      )}
    </div>
  );
}
