import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { BackLink, Badge, Card, Empty, PageHeader, Stat } from '@/components/ui';
import { ActionForm } from '@/components/forms/ActionForm';
import { ConfirmButton } from '@/components/forms/ConfirmButton';
import { createResource, createSection, deleteCourse, deleteResource, deleteSection } from '@/app/actions/admin';
import { PROGRAMS } from '@/data/nsct/sections';
import { DepartmentAssign, ExportQuestionsButton, PublishToggle, QuestionImport, ResourceImport } from './Widgets';

export default async function AdminCourse({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole('super_admin');
  const db = await createClient();
  const { data: course } = await db.from('courses').select('*').eq('id', id).maybeSingle();
  if (!course) notFound();
  const [{ data: sections }, { data: counts }, { data: resources }, { data: depts }, { data: assigned }] = await Promise.all([
    db.from('course_sections').select('*').eq('course_id', id).order('sort_order'),
    db.from('v_question_counts').select('section_id, difficulty, questions').eq('course_id', id),
    db.from('resources').select('id, title, kind, url, section_id').eq('course_id', id).order('created_at'),
    db.from('departments').select('id, name, universities(name)').order('name'),
    db.from('course_departments').select('department_id').eq('course_id', id),
  ]);
  const cnt = new Map<string, Record<string, number>>();
  for (const c of counts ?? []) cnt.set(c.section_id, { ...(cnt.get(c.section_id) ?? {}), [c.difficulty]: c.questions });
  const total = (counts ?? []).reduce((t, c) => t + c.questions, 0);
  const assignedSet = new Set((assigned ?? []).map((a) => a.department_id));
  const secName = new Map((sections ?? []).map((s) => [s.id, s.name]));

  return (
    <div className="space-y-6">
      <BackLink href="/admin/courses">Courses</BackLink>
      <PageHeader title={course.title} subtitle={<>{course.code} · {course.is_published ? <Badge tone="green">Published</Badge> : <Badge>Hidden</Badge>}</>}
        actions={<>
          <Link href={`/admin/courses/${id}/questions`} className="btn-secondary btn-sm">Browse questions</Link>
          <ExportQuestionsButton courseId={id} code={course.code} />
          <PublishToggle courseId={id} published={course.is_published} />
          <ConfirmButton label="Delete course" confirmLabel="Delete course, questions and results?" onConfirm={deleteCourse.bind(null, id)} />
        </>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Sections" value={sections?.length ?? 0} />
        <Stat label="Questions" value={total} />
        <Stat label="Resources" value={resources?.length ?? 0} />
        <Stat label="Departments" value={assignedSet.size} />
      </div>

      <Card title="Sections and question counts">
        {!sections?.length ? <Empty>No sections yet. Add one below or upload MCQs (sections are created from the file).</Empty> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>#</th><th>Section</th><th>Part</th><th className="text-right">Easy</th><th className="text-right">Medium</th><th className="text-right">Hard</th><th className="text-right">Mock weight</th><th></th></tr></thead>
              <tbody>
                {sections.map((s) => {
                  const c = cnt.get(s.id) ?? {};
                  return (
                    <tr key={s.id}>
                      <td className="text-slate-400">{s.sort_order}</td>
                      <td><Link className="link font-medium" href={`/admin/courses/${id}/questions?section=${s.id}`}>{s.name}</Link></td>
                      <td>{s.part === 'domain' ? <Badge tone="brand">Domain · {s.program}</Badge> : <Badge>Core</Badge>}</td>
                      <td className="text-right">{c.easy ?? 0}</td>
                      <td className="text-right">{c.medium ?? 0}</td>
                      <td className="text-right">{c.hard ?? 0}</td>
                      <td className="text-right">{Number(s.weight) ? `${s.weight}%` : 'equal'}</td>
                      <td className="text-right"><ConfirmButton label="Delete" confirmLabel="Delete section and its questions?" onConfirm={deleteSection.bind(null, s.id, id)} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium text-brand-600">Add a section</summary>
          <ActionForm action={createSection} className="mt-3 space-y-3" submitLabel="Add section">
            <input type="hidden" name="course_id" value={id} />
            <div className="grid gap-3 md:grid-cols-4">
              <div className="md:col-span-2"><label className="label">Name</label><input name="name" className="input" required /></div>
              <div><label className="label">Part</label><select name="part" className="input"><option value="core">Core (everyone)</option><option value="domain">Domain (one programme)</option></select></div>
              <div><label className="label">Programme (domain only)</label><select name="program" className="input"><option value="">–</option>{PROGRAMS.map((p) => <option key={p}>{p}</option>)}</select></div>
            </div>
            <div className="grid gap-3 md:grid-cols-4">
              <div><label className="label">Mock weight %</label><input name="weight" type="number" step="0.01" min="0" className="input" placeholder="0 = equal share" /></div>
              <div className="md:col-span-3"><label className="label">Description / syllabus</label><input name="description" className="input" /></div>
            </div>
          </ActionForm>
        </details>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card><QuestionImport courseId={id} /></Card>
        <Card title="Assign to departments">
          <DepartmentAssign courseId={id} departments={(depts ?? []).map((d) => ({ id: d.id, label: `${d.name} · ${(d.universities as unknown as { name: string } | null)?.name ?? ''}`, assigned: assignedSet.has(d.id) }))} />
        </Card>
      </div>

      <Card title="Resources">
        <div className="grid gap-6 xl:grid-cols-2">
          <div className="space-y-6">
            <ResourceImport courseId={id} />
            <details>
              <summary className="cursor-pointer text-sm font-medium text-brand-600">Add one resource</summary>
              <ActionForm action={createResource} className="mt-3 space-y-3" submitLabel="Add resource">
                <input type="hidden" name="course_id" value={id} />
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="md:col-span-2"><label className="label">Title</label><input name="title" className="input" required /></div>
                  <div><label className="label">Type</label><select name="kind" className="input"><option value="link">Link</option><option value="video">Video</option><option value="pdf">PDF</option><option value="note">Note (text)</option></select></div>
                </div>
                <div><label className="label">URL</label><input name="url" className="input" placeholder="https://" /></div>
                <div><label className="label">Section</label><select name="section_id" className="input"><option value="">General (whole course)</option>{(sections ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
                <div><label className="label">Text / description</label><textarea name="content" rows={4} className="input" /></div>
              </ActionForm>
            </details>
          </div>
          <div>
            {!resources?.length ? <Empty>No resources yet.</Empty> : (
              <ul className="max-h-[32rem] space-y-1 overflow-y-auto text-sm">
                {resources.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-1.5">
                    <span><Badge>{r.kind}</Badge> {r.url ? <a className="link" href={r.url} target="_blank" rel="noreferrer">{r.title}</a> : r.title}
                      <span className="text-xs text-slate-400"> · {r.section_id ? secName.get(r.section_id) : 'General'}</span></span>
                    <ConfirmButton label="×" confirmLabel="Delete" onConfirm={deleteResource.bind(null, r.id, id)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
