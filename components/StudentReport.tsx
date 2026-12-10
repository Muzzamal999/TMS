import { createClient } from '@/lib/supabase/server';
import type { SectionStat, StudentSummary } from '@/lib/types';
import { Card, Stat, ScoreBadge, pct, fmtDate, Empty } from '@/components/ui';
import { SectionMatrix } from '@/components/SectionMatrix';
import { AttemptList, ATTEMPT_SELECT, ScoreTrend, type AttemptRow } from '@/components/AttemptList';
import { WeakTopics } from '@/components/WeakTopics';
import { PromptResults } from '@/components/PromptResults';

export async function StudentReport({ studentId, resumable = false, promptLinkBase = '/prompt-submissions' }: { studentId: string; resumable?: boolean; promptLinkBase?: string }) {
  const db = await createClient();
  const [{ data: summary }, { data: stats }, { data: attempts }, { data: topics }] = await Promise.all([
    db.from('v_student_summary').select('*').eq('student_id', studentId).maybeSingle(),
    db.from('v_section_stats').select('*').eq('student_id', studentId),
    db.from('attempts').select(ATTEMPT_SELECT).eq('student_id', studentId).order('started_at', { ascending: false }).limit(100),
    db.from('v_topic_stats').select('section_name, topic, answered, correct').eq('student_id', studentId),
  ]);
  const s = summary as StudentSummary | null;
  const st = (stats ?? []) as SectionStat[];
  const at = (attempts ?? []) as unknown as AttemptRow[];
  if (!s) return <Empty>Student not found or you do not have access.</Empty>;

  // weakest / strongest sections (min 5 answered)
  const bySection = new Map<string, { name: string; a: number; c: number }>();
  for (const x of st) {
    const e = bySection.get(x.section_id) ?? { name: x.section_name, a: 0, c: 0 };
    e.a += x.answered; e.c += x.correct; bySection.set(x.section_id, e);
  }
  const ranked = [...bySection.values()].filter((x) => x.a >= 5).map((x) => ({ ...x, p: pct(x.c, x.a)! })).sort((a, b) => a.p - b.p);
  const courses = [...new Set(st.map((x) => x.course_id))];
  const sectionsByCourse = new Map<string, { id: string; name: string; part: string; sort_order: number }[]>();
  if (courses.length) {
    const { data: secs } = await db.from('course_sections').select('id, name, part, sort_order, course_id').in('course_id', courses);
    for (const sec of secs ?? []) {
      const list = sectionsByCourse.get(sec.course_id) ?? [];
      list.push(sec); sectionsByCourse.set(sec.course_id, list);
    }
  }
  const { data: courseRows } = courses.length ? await db.from('courses').select('id, title').in('id', courses) : { data: [] };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Tests taken" value={s.attempts} hint={`${s.mock_attempts} mock`} />
        <Stat label="Questions answered" value={s.questions_answered} />
        <Stat label="Accuracy" value={<ScoreBadge score={pct(s.questions_correct, s.questions_answered)} />} />
        <Stat label="Best mock" value={<ScoreBadge score={s.best_mock} />} />
        <Stat label="Last active" value={<span className="text-base">{fmtDate(s.last_active)}</span>} />
      </div>
      {ranked.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card title="Needs work">
            <ul className="space-y-2 text-sm">{ranked.slice(0, 3).map((r) => <li key={r.name} className="flex justify-between"><span>{r.name}</span><ScoreBadge score={r.p} /></li>)}</ul>
          </Card>
          <Card title="Strongest">
            <ul className="space-y-2 text-sm">{[...ranked].reverse().slice(0, 3).map((r) => <li key={r.name} className="flex justify-between"><span>{r.name}</span><ScoreBadge score={r.p} /></li>)}</ul>
          </Card>
        </div>
      )}
      <Card title="Weakest topics"><WeakTopics rows={topics ?? []} /></Card>
      <Card title="Score trend"><ScoreTrend attempts={at} />{at.filter((a) => a.submitted_at).length < 2 && <p className="text-sm text-slate-500">Take at least two tests to see a trend.</p>}</Card>
      {courses.map((cid) => (
        <Card key={cid} title={`Accuracy by section and difficulty · ${(courseRows ?? []).find((c) => c.id === cid)?.title ?? ''}`}>
          <SectionMatrix stats={st.filter((x) => x.course_id === cid)} sections={sectionsByCourse.get(cid)} />
        </Card>
      ))}
      <Card title="Part B: prompt writing"><PromptResults studentId={studentId} linkBase={promptLinkBase} /></Card>
      <Card title="Test history"><AttemptList attempts={at} resumable={resumable} /></Card>
    </div>
  );
}
