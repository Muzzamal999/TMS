import Link from 'next/link';
import type { StudentSummary } from '@/lib/types';
import { Empty, ScoreBadge, fmtDate, pct } from '@/components/ui';
import { StudentActions } from '@/components/StudentActions';
import { ExportButton } from '@/components/ExportButton';

export function StudentTable({ rows, showDepartment = false, manage = false }: { rows: StudentSummary[]; showDepartment?: boolean; manage?: boolean }) {
  if (!rows.length) return <Empty>No students yet.</Empty>;
  const exportRows = rows.map((s) => ({
    Name: s.full_name, 'Roll no': s.roll_no ?? '', Email: s.email,
    University: s.university_name ?? '', Department: s.department_name ?? '',
    Tests: s.attempts, 'Mock tests': s.mock_attempts, 'Average %': s.avg_score ?? '', 'Best mock %': s.best_mock ?? '',
    'Questions answered': s.questions_answered, 'Accuracy %': pct(s.questions_correct, s.questions_answered) ?? '',
    'Last active': s.last_active ? new Date(s.last_active).toLocaleString() : '',
  }));
  return (
    <div className="space-y-3">
      <div className="flex justify-end"><ExportButton rows={exportRows} filename="student-progress.xlsx" label="Export progress (Excel)" /></div>
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Student</th>
              {showDepartment && <th>Department</th>}
              <th className="text-right">Tests</th>
              <th className="text-right">Questions</th>
              <th className="text-center">Accuracy</th>
              <th className="text-center">Avg score</th>
              <th className="text-center">Best mock</th>
              <th>Last active</th>
              {manage && <th>Manage</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.student_id}>
                <td>
                  <Link href={`/students/${s.student_id}`} className="link font-medium">{s.full_name || s.email}</Link>
                  <div className="text-xs text-slate-500">{s.roll_no ? `${s.roll_no} · ` : ''}{s.email}</div>
                </td>
                {showDepartment && <td className="text-xs">{s.department_name ?? '–'}<div className="text-slate-400">{s.university_name}</div></td>}
                <td className="text-right">{s.attempts}</td>
                <td className="text-right">{s.questions_answered}</td>
                <td className="text-center"><ScoreBadge score={pct(s.questions_correct, s.questions_answered)} /></td>
                <td className="text-center"><ScoreBadge score={s.avg_score} /></td>
                <td className="text-center"><ScoreBadge score={s.best_mock} /></td>
                <td className="text-xs">{fmtDate(s.last_active)}</td>
                {manage && <td><StudentActions id={s.student_id} name={s.full_name || s.email} /></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
