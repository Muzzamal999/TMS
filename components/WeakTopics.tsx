import { Empty, ProgressBar, pct } from '@/components/ui';

type Row = { section_name: string; topic: string; answered: number; correct: number };

/** Worst topics by accuracy (at least `min` answers each). Rows may repeat a topic; they are summed. */
export function WeakTopics({ rows, min = 3, limit = 8 }: { rows: Row[]; min?: number; limit?: number }) {
  const m = new Map<string, Row>();
  for (const r of rows) {
    const k = `${r.section_name}|${r.topic}`;
    const e = m.get(k) ?? { section_name: r.section_name, topic: r.topic, answered: 0, correct: 0 };
    e.answered += r.answered; e.correct += r.correct; m.set(k, e);
  }
  const list = [...m.values()].filter((r) => r.answered >= min)
    .map((r) => ({ ...r, p: pct(r.correct, r.answered)! }))
    .sort((a, b) => a.p - b.p || b.answered - a.answered)
    .slice(0, limit);
  if (!list.length) return <Empty>Not enough answers yet. Topics appear after {min}+ questions each.</Empty>;
  return (
    <ul className="space-y-3">
      {list.map((r) => (
        <li key={`${r.section_name}|${r.topic}`}>
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span><span className="font-medium text-slate-800">{r.topic}</span> <span className="text-xs text-slate-400">· {r.section_name}</span></span>
            <span className="whitespace-nowrap text-xs text-slate-500">{r.correct}/{r.answered} · {r.p}%</span>
          </div>
          <ProgressBar value={r.p} className="mt-1" />
        </li>
      ))}
    </ul>
  );
}
