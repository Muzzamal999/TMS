// Generates SQL inserting the NSCT course, sections and questions (for local DB tests).
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const q = (s) => s == null ? 'null' : `'${String(s).replace(/'/g, "''")}'`;
const src = fs.readFileSync(path.join(dir, 'sections.ts'), 'utf8');
const re = /(core|domain)\((?:'([^']+)',\s*)?'([^']+)',\s*'([^']+)'/g;
let out = "insert into courses (id, code, title) values ('00000000-0000-0000-0000-0000000000c1', 'NSCT-2027', 'NSCT');\n";
let m, i = 0; const slugs = [];
while ((m = re.exec(src))) {
  const [, kind, program, slug, name] = m;
  const isDomain = kind === 'domain';
  const [pg, sl, nm] = isDomain ? [program, slug, name] : [null, program ?? slug, isDomain ? name : slug];
  i++;
  const realSlug = isDomain ? slug : program; const realName = isDomain ? name : slug;
  slugs.push(realSlug);
  out += `insert into course_sections (course_id, slug, name, part, program, weight, sort_order) values ('00000000-0000-0000-0000-0000000000c1', ${q(realSlug)}, ${q(realName)}, '${kind}', ${q(isDomain ? program : null)}, ${isDomain ? 8.33 : 7.5}, ${i});\n`;
}
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  let d;
  try { d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { console.error('skip unreadable', f); continue; }
  for (const x of d.questions) {
    out += `insert into questions (course_id, section_id, topic, difficulty, question, options, correct_index, explanation) select course_id, id, ${q(x.topic)}, ${q(x.difficulty)}, ${q(x.question)}, ${q(JSON.stringify(x.options))}::jsonb, ${x.answer}, ${q(x.explanation)} from course_sections where slug = ${q(d.section)} on conflict do nothing;\n`;
  }
}
out += "insert into prompt_tasks (id, course_id, title, scenario) values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000c1', 'Test task', 'Write a prompt');\n";
process.stdout.write(out);
console.error('sections', i);
