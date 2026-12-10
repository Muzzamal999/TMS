import { createClient } from '@/lib/supabase/server';
import { Empty, ScoreBadge } from '@/components/ui';

type Row = { rank: number; student_id: string; full_name: string; best_mock: number | null; avg_score: number | null; tests: number; is_me: boolean };

/** Top 10 of the caller's own department for one course, plus the caller's own rank. */
export async function Leaderboard({ courseId }: { courseId: string }) {
  const db = await createClient();
  const { data, error } = await db.rpc('get_department_leaderboard', { p_course: courseId });
  if (error) return <p className="text-sm text-red-600">{error.message}</p>;
  const rows = (data ?? []) as Row[];
  if (!rows.length) return <Empty>No one in your department has submitted a test yet. Be the first!</Empty>;
  const me = rows.find((r) => r.is_me);
  return (
    <div className="space-y-2">
      <table className="table">
        <thead><tr><th>#</th><th>Student</th><th className="text-center">Best mock</th><th className="text-center">Average</th><th className="text-right">Tests</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.student_id} className={r.is_me ? 'bg-brand-50 font-medium' : ''}>
              <td>{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</td>
              <td>{r.full_name || 'Student'}{r.is_me && ' (you)'}</td>
              <td className="text-center"><ScoreBadge score={r.best_mock} /></td>
              <td className="text-center"><ScoreBadge score={r.avg_score} /></td>
              <td className="text-right">{r.tests}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!me && <p className="text-xs text-slate-500">Submit a test to appear on the leaderboard.</p>}
      <p className="text-xs text-slate-400">Ranked by best mock score, then average score. Only your own department is shown.</p>
    </div>
  );
}
