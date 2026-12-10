// usage: node _validate.mjs file.json [...]
// Checks format of each file, and duplicate questions across all given files of the same section.
import fs from 'node:fs';
let bad = 0;
const bySection = new Map();
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const totals = new Map();
for (const f of process.argv.slice(2)) {
  let d;
  try { d = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.log(f, 'INVALID JSON', e.message); bad++; continue; }
  const c = { easy: 0, medium: 0, hard: 0 }; const pos = [0,0,0,0];
  if (!d.section || !Array.isArray(d.questions)) { console.log(f, 'missing section/questions'); bad++; continue; }
  const seen = bySection.get(d.section) ?? new Map(); bySection.set(d.section, seen);
  d.questions.forEach((q, i) => {
    const err = [];
    if (!['easy','medium','hard'].includes(q.difficulty)) err.push('difficulty');
    if (typeof q.question !== 'string' || q.question.length < 10) err.push('question');
    if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some(o => typeof o !== 'string' || !o.trim())) err.push('options');
    else if (new Set(q.options.map(o=>o.trim().toLowerCase())).size !== 4) err.push('duplicate options');
    if (![0,1,2,3].includes(q.answer)) err.push('answer');
    if (typeof q.explanation !== 'string' || q.explanation.length < 10) err.push('explanation');
    if (typeof q.topic !== 'string' || !q.topic) err.push('topic');
    if (typeof q.question === 'string') {
      const k = norm(q.question);
      if (seen.has(k)) err.push(`duplicate of ${seen.get(k)}`); else seen.set(k, `${f}#${i}`);
    }
    if (err.length) { bad++; console.log(f, '#'+i, err.join(',')); }
    c[q.difficulty] = (c[q.difficulty]||0)+1; pos[q.answer]++;
  });
  const t = totals.get(d.section) ?? { easy: 0, medium: 0, hard: 0 };
  for (const k of ['easy','medium','hard']) t[k] += c[k] || 0; totals.set(d.section, t);
  console.log(f, JSON.stringify(c), 'answer positions', pos.join('/'));
}
let grand = 0;
for (const [s, t] of totals) { const n = t.easy + t.medium + t.hard; grand += n; console.log('SECTION', s, JSON.stringify(t), 'total', n); }
console.log('GRAND TOTAL', grand, bad ? `PROBLEMS: ${bad}` : 'OK');
process.exit(bad ? 1 : 0);
