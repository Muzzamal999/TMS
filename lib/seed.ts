import type { SupabaseClient } from '@supabase/supabase-js';
import { NSCT_COURSE, NSCT_GENERAL_RESOURCES, NSCT_SECTIONS } from '@/data/nsct/sections';
import { NSCT_QUESTION_FILES, type QuestionFile } from '@/data/nsct';
import { PROMPT_TASKS } from '@/data/nsct/prompt-tasks';

export const DEFAULT_ADMIN = { email: 'admin@gmail.com', password: 'admin123' };

type Log = (line: string) => void;

/** Number of setup steps: 1 base step + one per question file. */
export const SEED_STEPS = 1 + NSCT_QUESTION_FILES.length;

/** Create the super admin if there is none. Idempotent. */
export async function seedAdmin(db: SupabaseClient, log: Log) {
  const { data: existing } = await db.from('profiles').select('id, email').eq('role', 'super_admin').limit(1);
  if (existing && existing.length) {
    log(`Super admin already exists (${existing[0].email}). Skipped.`);
    return;
  }
  const { data, error } = await db.auth.admin.createUser({
    email: DEFAULT_ADMIN.email,
    password: DEFAULT_ADMIN.password,
    email_confirm: true,
    app_metadata: { role: 'super_admin', must_change_password: true },
    user_metadata: { full_name: 'Super Admin' },
  });
  if (error) {
    // the auth user may exist already (e.g. a previous partial run): promote it
    const { data: list } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const user = list?.users.find((u) => u.email?.toLowerCase() === DEFAULT_ADMIN.email);
    if (!user) throw new Error(`Could not create admin: ${error.message}`);
    await db.from('profiles').upsert({ id: user.id, email: user.email!, full_name: 'Super Admin', role: 'super_admin' });
    log(`Promoted existing user ${DEFAULT_ADMIN.email} to super admin.`);
    return;
  }
  // the trigger creates the profile; make sure the role is right even if the trigger was missing
  await db.from('profiles').upsert({ id: data.user.id, email: DEFAULT_ADMIN.email, full_name: 'Super Admin', role: 'super_admin' });
  log(`Created super admin ${DEFAULT_ADMIN.email} / ${DEFAULT_ADMIN.password}. Change this password after signing in.`);
}

function filesFor(slug: string): QuestionFile[] {
  return NSCT_QUESTION_FILES.filter((f) => f.section === slug);
}

/** Step 0: admin, NSCT course, sections, general resources, study guides, Part B prompt tasks. Idempotent. */
export async function seedBase(db: SupabaseClient, log: Log): Promise<string> {
  await seedAdmin(db, log);

  const { data: course, error: cErr } = await db
    .from('courses')
    .upsert({ code: NSCT_COURSE.code, title: NSCT_COURSE.title, description: NSCT_COURSE.description, is_published: true }, { onConflict: 'code' })
    .select('id')
    .single();
  if (cErr || !course) throw new Error(`Course: ${cErr?.message}`);
  log(`Course "${NSCT_COURSE.title}" ready.`);

  const sectionRows = NSCT_SECTIONS.map((s, i) => ({
    course_id: course.id, slug: s.slug, name: s.name, part: s.part, program: s.program,
    weight: s.weight, description: s.description, sort_order: i + 1,
  }));
  const { data: sections, error: sErr } = await db
    .from('course_sections')
    .upsert(sectionRows, { onConflict: 'course_id,slug' })
    .select('id, slug, name, description');
  if (sErr || !sections) throw new Error(`Sections: ${sErr?.message}`);
  log(`${sections.length} sections ready (10 Computing Core + 18 Domain Core).`);

  // resources: general ones + one study guide note per section (topics merged from every file of the section)
  const { data: existingRes } = await db.from('resources').select('id, title').eq('course_id', course.id);
  const have = new Map((existingRes ?? []).map((r) => [r.title, r.id as string]));
  const guides = sections.map((s) => {
    const qs = filesFor(s.slug).flatMap((f) => f.questions);
    const counts = { easy: 0, medium: 0, hard: 0 };
    for (const q of qs) counts[q.difficulty]++;
    const topics = [...new Set(qs.map((q) => q.topic))].sort((a, b) => a.localeCompare(b));
    return {
      course_id: course.id, section_id: s.id, kind: 'note' as const, url: null,
      title: `${s.name}: study guide`,
      content:
        `Syllabus: ${s.description}\n\n` +
        `Question bank: ${qs.length} MCQs (${counts.easy} easy, ${counts.medium} medium, ${counts.hard} hard).\n\n` +
        `Topics covered:\n${topics.map((t) => `- ${t}`).join('\n')}\n\n` +
        'How to study: start with an easy practice set, read every explanation, then move to medium and hard. ' +
        'Use "Retry my mistakes" after each session, and aim for 70%+ on hard sets before your mock tests.',
    };
  });
  const general = NSCT_GENERAL_RESOURCES.map((r) => ({ course_id: course.id, section_id: null, title: r.title, kind: r.kind, url: r.url, content: r.content }));
  const toInsert = [...general, ...guides].filter((r) => !have.has(r.title));
  if (toInsert.length) {
    const { error } = await db.from('resources').insert(toInsert);
    if (error) throw new Error(`Resources: ${error.message}`);
  }
  // refresh existing study guides so topic lists and counts follow the current bank
  for (const g of guides) {
    const id = have.get(g.title);
    if (id) await db.from('resources').update({ content: g.content }).eq('id', id);
  }
  log(`Resources: ${toInsert.length} added, ${guides.length - guides.filter((g) => !have.has(g.title)).length} study guides refreshed.`);

  const { error: pErr } = await db.from('prompt_tasks').upsert(
    PROMPT_TASKS.map((t, i) => ({ course_id: course.id, title: t.title, scenario: t.scenario, sort_order: i + 1 })),
    { onConflict: 'course_id,title' },
  );
  if (pErr) throw new Error(`Prompt-writing tasks: ${pErr.message}`);
  log(`Part B prompt-writing tasks: ${PROMPT_TASKS.length} ready.`);
  return course.id as string;
}

/** Step n (1..files): load one question file. Idempotent (duplicates are skipped). */
export async function seedQuestionFile(db: SupabaseClient, index: number, log: Log) {
  const file = NSCT_QUESTION_FILES[index];
  if (!file) throw new Error(`No question file #${index}`);
  const { data: course } = await db.from('courses').select('id').eq('code', NSCT_COURSE.code).single();
  if (!course) throw new Error('Run the first setup step first (course missing).');
  const { data: section } = await db.from('course_sections').select('id').eq('course_id', course.id).eq('slug', file.section).maybeSingle();
  if (!section) { log(`Skipped unknown section ${file.section}`); return 0; }
  const rows = file.questions.map((q) => ({
    course_id: course.id, section_id: section.id, topic: q.topic, difficulty: q.difficulty,
    question: q.question, options: q.options, correct_index: q.answer, explanation: q.explanation,
  }));
  let inserted = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const { error, count } = await db
      .from('questions')
      .upsert(rows.slice(i, i + 500), { onConflict: 'section_id,fingerprint', ignoreDuplicates: true, count: 'exact' });
    if (error) throw new Error(`Questions for ${file.section}: ${error.message}`);
    inserted += count ?? 0;
  }
  log(`${file.section}: ${rows.length} questions in file, ${inserted} new.`);
  return inserted;
}

/** Everything in one go (used by `npm run seed`). */
export async function seedNsct(db: SupabaseClient, log: Log) {
  const courseId = await seedBase(db, log);
  let added = 0;
  for (let i = 0; i < NSCT_QUESTION_FILES.length; i++) added += await seedQuestionFile(db, i, () => {});
  const { count } = await db.from('questions').select('id', { count: 'exact', head: true }).eq('course_id', courseId);
  log(`Question bank: ${added} new, ${count} total.`);
  return courseId;
}
