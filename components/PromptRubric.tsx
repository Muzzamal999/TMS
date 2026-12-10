import { PROMPT_RUBRIC } from '@/data/nsct/prompt-tasks';

export function PromptRubric() {
  return (
    <div className="space-y-2 text-sm">
      {PROMPT_RUBRIC.map((c, i) => (
        <div key={c.key}>
          <div className="font-medium text-slate-800">C{i + 1}. {c.name} <span className="text-xs text-slate-400">({c.weight} marks)</span></div>
          <div className="text-xs text-slate-500">{c.hint}</div>
        </div>
      ))}
      <p className="pt-1 text-xs text-slate-500">Each criterion is scored at level 0–4; marks = weight × level ÷ 4. Bands: 80+ Distinguished, 65–79 Proficient, 50–64 Competent, below 50 Not yet competent.</p>
    </div>
  );
}
