# University LMS · NSCT Prep

A university learning management portal built with **Next.js 15** and **Supabase**, designed to run on free tiers
(Vercel Hobby + Supabase Free). The first course is preparation for HEC's **National Skills Competency Test (NSCT)**,
with a bank of **11,980 original MCQs** across all 28 NSCT courses (595 per Computing Core course, 335 per Domain Core course) at easy, medium and hard levels, plus Part B prompt-writing practice with rubric-based grading.

## Roles

| Role | Can do |
|---|---|
| **Super admin** | Register universities and departments, create focal person accounts, create courses and sections, bulk upload MCQs and resources (Excel/CSV), edit/export the question bank, assign courses to departments, register students into any department, track every department and student. |
| **Department focal person** | Bulk register students for their own department (default passwords generated), download the credentials as Excel, reset passwords, remove students, grade their students' Part B prompts, track their department only: per-student progress, section × difficulty heatmap, weakest topics, top performers, inactive students, Excel export. |
| **Student** | See assigned courses, read study resources, take practice tests (by section, difficulty, length, optional timer; unseen questions first, or only unseen, or "retry my mistakes") and full NSCT-style mock tests (weighted paper, 2 hour timer), review answers with explanations, practise Part B prompt writing (30-minute timer, word counter, rubric, self-assessment), track progress by section, difficulty and topic, and see a department leaderboard. |

Role scoping is enforced **in the database** with Supabase Auth + Row Level Security (see `supabase/schema.sql`):
students only see themselves, focal persons only their department, admin sees everything. The answer key column
(`questions.correct_index`) is not readable by any signed-in user through the API: scoring happens in
`security definer` functions, and answers are only revealed after a test is submitted.

## NSCT course content

Structure follows HEC's *NSCT 2027 Framework, Design and Specification*:

- **Part A (MCQs, 2 hours, 50–70 questions, no negative marking)**
  - Section I, Computing Core (75%): Programming Fundamentals, OOP, Database Systems, Data Structures, Information Security, Artificial Intelligence, Computer Networks, Software Engineering, Operating Systems, Analysis of Algorithms. **595 questions each (~198 easy / ~199 medium / ~198 hard).**
  - Section II, Domain Core (25%): three courses per programme (BS CS, SE, AI, DS, Cyber Security, IT), 18 in total. **335 questions each (~112 easy / ~112 medium / ~111 hard).**
- **Part B** (prompt writing, 30 minutes): six original practice scenarios (hospital OPD queue, admission merit list, crop disease reporting,
  load-shedding schedules, mobile-wallet fraud, urban flooding). Students write a 300–600 word prompt; focal persons (own department) or the
  admin grade it on the five NSCT criteria (C1 20, C2 25, C3 25, C4 20, C5 10 marks; levels 0–4) and the result shows its band
  (Distinguished / Proficient / Competent / Not yet competent).

The mock test builds a paper weighted like the real test: ~5 questions from each core course plus ~5 from each of the
student's own programme's three domain courses (set by the department's *programme* field), with mixed difficulty.

All questions in `data/nsct/*.json` were written for this project (a section can span several files, e.g. `oop.json`, `oop--a1.json`).
Check them with `npm run validate:questions`. `data/nsct/index.ts` is generated from the folder automatically before `dev`, `build` and `seed`
(`npm run gen:index`), so adding a file is enough.

### Practice and tracking features

- **Unseen first:** practice sets prefer questions the student has never had in a submitted test.
- **Retry my mistakes:** a set built from questions whose latest submitted answer was wrong or skipped.
- **Topic tracking:** weakest topics per student and per department, alongside the section × difficulty heatmap.
- **Department leaderboard:** students see the top 10 of their own department (by best mock, then average) and their own rank.

## 1. Create the Supabase project (free)

1. Sign up at <https://supabase.com> and create a new project (Free plan). Note the database password.
2. **SQL Editor → New query**: paste the whole of `supabase/schema.sql` and press **Run**.
3. **Authentication → Sign In / Providers → Email**: keep Email enabled and turn **off "Allow new users to sign up"**
   (accounts are created by the admin and focal persons only). You can also turn off "Confirm email".
4. **Project Settings → API**: copy the *Project URL*, the *anon public* key and the *service_role* key.

## 2. Run locally

```bash
npm install
cp .env.example .env.local     # fill in the three Supabase values and a long random SETUP_TOKEN
npm run dev                    # http://localhost:3000
```

Then load the admin account and the NSCT course, either:

- open <http://localhost:3000/setup>, enter your `SETUP_TOKEN`, press **Run setup** (it loads the bank one file per request
  with a progress bar, so it stays within free serverless time limits; if it stops, press it again and it continues safely); or
- run `npm run seed`.

Both are safe to repeat. Sign in with **admin@gmail.com / admin123** and **change the password immediately**
(My account → Change password).

## 3. Deploy free on Vercel

1. Push this folder to a GitHub repository.
2. At <https://vercel.com> → **Add New → Project** → import the repo (framework: Next.js, no settings to change).
3. Add the environment variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `SETUP_TOKEN` and deploy.
4. In Supabase → **Authentication → URL Configuration**, set *Site URL* to your Vercel URL.
5. Visit `https://<your-app>.vercel.app/setup` once (skip if you already seeded the same Supabase project locally).

> Free Supabase projects pause after a week without activity; open the dashboard to resume. The free database (500 MB)
> holds hundreds of thousands of test answers comfortably.

## 4. First steps in the app

1. **Admin → Universities & departments**: add a university, then its departments (pick the degree programme so the right NSCT Section II is used).
2. Open a department → **create the focal person** account and share the login it shows.
3. **Admin → Courses → NSCT** → *Assign to departments* (or "Assign to all departments").
4. Focal person signs in → **Register students** → upload the Excel list → **Download credentials** and share with students.
5. Students sign in, change their password, and start practising.

## Bulk upload formats (Excel .xlsx or CSV)

Download ready-made templates from the upload boxes in the app.

**MCQs** (Admin → course page): `section, topic, difficulty, question, option_a, option_b, option_c, option_d, answer, explanation`
- `difficulty`: easy / medium / hard · `answer`: A, B, C or D · unknown sections are created automatically · exact duplicates (same question and options in the same section) are skipped.

**Resources**: `title, type, url, section, content` — `type` is link, video, pdf or note. For PDFs/videos, paste a public link
(Google Drive, YouTube, Supabase Storage).

**Students** (focal person or admin): `full_name, roll_no, email` — email is optional; if empty a login like
`bscs21001.cs@students.lms.local` is generated from the roll number. Default passwords look like `Kx7m-4821` and are
shown only once, in the downloaded credentials file. Use **Reset password** if one is lost.

## Project layout

```
app/
  login, setup                 public pages
  (app)/admin/...              super admin: overview, institutions, departments, courses, question bank, students
  (app)/focal/...              focal person: overview, students, register
  (app)/student/...            student: dashboard, course, test runner, progress, history
  (app)/students/[id]          per-student report (admin + focal)
  (app)/attempts/[id]          result review with explanations
  (app)/student/prompt-writing Part B tasks and the timed prompt editor
  (app)/prompt-submissions/[id] Part B submission view + grading form
  (app)/grading                Part B grading queue (focal person: own department; admin: all)
  actions/                     server actions (admin, users, auth)
components/                    UI, bulk import, section heatmap, reports
data/nsct/                     NSCT sections + question bank JSON
lib/                           Supabase clients, auth helpers, seed, spreadsheet helpers
supabase/schema.sql            tables, RLS policies, test engine functions, tracking views
scripts/seed.ts                CLI seed (admin + NSCT)
scripts/gen-question-index.mjs regenerates data/nsct/index.ts from the JSON files
supabase/test/                 local Postgres security tests (stub of Supabase auth + rls_test.sql)
```

## Security notes

- Change `admin123` right after the first sign-in, and keep `SUPABASE_SERVICE_ROLE_KEY` and `SETUP_TOKEN` secret (server-only env vars).
- Turn off public sign-ups in Supabase. Even if someone signs up, they get the student role with no department and see nothing.
- Every server action checks the caller's role; the database enforces the same rules through RLS.
