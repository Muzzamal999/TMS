import { pct } from '@/components/ui';

type Stat = { section_id: string; section_name: string; part: string; sort_order: number; difficulty: string; answered: number; correct: number };

function cell(correct: number, answered: number) {
  const p = pct(correct, answered);
  const bg = p == null ? 'bg-slate-50 text-slate-400' : p >= 70 ? 'bg-emerald-100 text-emerald-900' : p >= 50 ? 'bg-amber-100 text-amber-900' : 'bg-red-100 text-red-900';
  return (
    <td className={`text-center ${bg}`}>
      {p == null ? '–' : <><span className="font-semibold">{p}%</span><span className="block text-[10px] opacity-70">{correct}/{answered}</span></>}
    </td>
  );
}

/** Section x difficulty accuracy table. Works for one student or a whole department. */
export function SectionMatrix({ stats, sections }: {
  stats: Stat[];
  /** optional full list so untouched sections still show */
  sections?: { id: string; name: string; part: string; sort_order: number }[];
}) {
  const map = new Map<string, { name: string; part: string; order: number; d: Record<string, { a: number; c: number }> }>();
  for (const s of sections ?? []) map.set(s.id, { name: s.name, part: s.part, order: s.sort_order, d: {} });
  for (const s of stats) {
    const e = map.get(s.section_id) ?? { name: s.section_name, part: s.part, order: s.sort_order, d: {} };
    const cur = e.d[s.difficulty] ?? { a: 0, c: 0 };
    e.d[s.difficulty] = { a: cur.a + s.answered, c: cur.c + s.correct };
    map.set(s.section_id, e);
  }
  const rows = [...map.entries()].sort((a, b) => a[1].order - b[1].order);
  if (!rows.length) return <p className="text-sm text-slate-500">No test data yet.</p>;
  const total = (d: Record<string, { a: number; c: number }>) =>
    Object.values(d).reduce((t, x) => ({ a: t.a + x.a, c: t.c + x.c }), { a: 0, c: 0 });
  return (
    <div className="overflow-x-auto">
      <table className="table">
        <thead>
          <tr><th>Section</th><th className="text-center">Easy</th><th className="text-center">Medium</th><th className="text-center">Hard</th><th className="text-center">Overall</th></tr>
        </thead>
        <tbody>
          {rows.map(([id, r]) => {
            const t = total(r.d);
            return (
              <tr key={id}>
                <td>
                  <div className="font-medium text-slate-800">{r.name}</div>
                  <div className="text-xs text-slate-400">{r.part === 'domain' ? 'Section II · Domain core' : 'Section I · Computing core'}</div>
                </td>
                {cell(r.d.easy?.c ?? 0, r.d.easy?.a ?? 0)}
                {cell(r.d.medium?.c ?? 0, r.d.medium?.a ?? 0)}
                {cell(r.d.hard?.c ?? 0, r.d.hard?.a ?? 0)}
                {cell(t.c, t.a)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
