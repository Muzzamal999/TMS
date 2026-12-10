import Link from 'next/link';
import { Badge, DifficultyBadge, Empty, ScoreBadge, fmtDate } from '@/components/ui';

export type AttemptRow = {
  id: string; mode: string; source?: string | null; difficulty: string | null; total: number; correct: number; score: number | null;
  started_at: string; submitted_at: string | null;
  courses: { title: string } | null; course_sections: { name: string } | null;
};

export const ATTEMPT_SELECT = 'id, mode, source, difficulty, total, correct, score, started_at, submitted_at, courses(title), course_sections(name)';

export function AttemptList({ attempts, resumable = false }: { attempts: AttemptRow[]; resumable?: boolean }) {
  if (!attempts.length) return <Empty>No tests taken yet.</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="table">
        <thead><tr><th>Date</th><th>Test</th><th>Level</th><th className="text-right">Correct</th><th className="text-center">Score</th><th></th></tr></thead>
        <tbody>
          {attempts.map((a) => (
            <tr key={a.id}>
              <td className="whitespace-nowrap text-xs">{fmtDate(a.submitted_at ?? a.started_at, true)}</td>
              <td>
                {a.mode === 'mock' ? <Badge tone="brand">Mock test</Badge> : a.source === 'mistakes' ? <Badge tone="amber">Mistakes retry</Badge> : <Badge>Practice</Badge>}{' '}
                <span className="text-sm">{a.course_sections?.name ?? (a.mode === 'mock' ? 'Full paper' : 'All sections')}</span>
                <div className="text-xs text-slate-400">{a.courses?.title}</div>
              </td>
              <td>{a.mode === 'mock' ? <Badge>Mixed</Badge> : <DifficultyBadge d={a.difficulty} />}</td>
              <td className="text-right">{a.submitted_at ? `${a.correct}/${a.total}` : `– /${a.total}`}</td>
              <td className="text-center">{a.submitted_at ? <ScoreBadge score={a.score} /> : <Badge tone="amber">In progress</Badge>}</td>
              <td className="text-right">
                {a.submitted_at
                  ? <Link className="link text-sm" href={`/attempts/${a.id}`}>Review</Link>
                  : resumable ? <Link className="link text-sm" href={`/student/test/${a.id}`}>Resume</Link> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ScoreTrend({ attempts }: { attempts: AttemptRow[] }) {
  const done = attempts.filter((a) => a.submitted_at && a.score != null).slice(0, 30).reverse();
  if (done.length < 2) return null;
  return (
    <div>
      <div className="flex h-28 items-end gap-1">
        {done.map((a) => {
          const s = Number(a.score);
          const color = s >= 70 ? 'bg-emerald-500' : s >= 50 ? 'bg-amber-500' : 'bg-red-500';
          return (
            <div key={a.id} className="group relative flex-1">
              <div className={`${color} ${a.mode === 'mock' ? 'ring-2 ring-brand-500' : ''} rounded-t`} style={{ height: `${Math.max(4, s)}%`, minHeight: 3 }} title={`${fmtDate(a.submitted_at)}: ${s.toFixed(0)}% (${a.mode})`} />
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-slate-500">Last {done.length} tests, oldest to newest. Outlined bars are mock tests.</p>
    </div>
  );
}
