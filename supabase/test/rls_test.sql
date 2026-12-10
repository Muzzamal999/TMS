\set ON_ERROR_STOP 1
\pset footer off
-- setup data as superuser
insert into universities (id, name) values ('00000000-0000-0000-0000-0000000000a1', 'Test University');
insert into departments (id, university_id, name, code, program) values
 ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', 'Computer Science', 'CS', 'BS CS'),
 ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000a1', 'Information Technology', 'IT', 'BS IT');
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
 ('00000000-0000-0000-0000-000000000001', 'admin@gmail.com', '{"full_name":"Admin"}', '{"role":"super_admin"}'),
 ('00000000-0000-0000-0000-000000000002', 'focal.cs@x.pk', '{"full_name":"Focal CS"}', '{"role":"focal_person","department_id":"00000000-0000-0000-0000-0000000000d1"}'),
 ('00000000-0000-0000-0000-000000000003', 'a@x.pk', '{"full_name":"Student A","roll_no":"CS-1"}', '{"role":"student","department_id":"00000000-0000-0000-0000-0000000000d1"}'),
 ('00000000-0000-0000-0000-000000000004', 'b@x.pk', '{"full_name":"Student B"}', '{"role":"student","department_id":"00000000-0000-0000-0000-0000000000d2"}'),
 ('00000000-0000-0000-0000-000000000005', 'hacker@x.pk', '{"full_name":"Self signup"}', '{}'),
 ('00000000-0000-0000-0000-000000000006', 'focal.it@x.pk', '{"full_name":"Focal IT"}', '{"role":"focal_person","department_id":"00000000-0000-0000-0000-0000000000d2"}');
insert into course_departments (course_id, department_id) values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1');
select email, role, department_id is not null as has_dept from profiles order by email;

-- ===== Student A =====
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
select 'A courses' t, count(*) from courses;
select 'A sees profiles' t, count(*) from profiles;
select 'A questions visible' t, count(*) from questions;
\set ON_ERROR_STOP 0
select 'A reads answer key (must fail)' t, correct_index from questions limit 1;
update profiles set role = 'super_admin' where id = auth.uid();
insert into attempts (student_id, course_id, mode) values (auth.uid(), '00000000-0000-0000-0000-0000000000c1', 'practice');
\set ON_ERROR_STOP 1
update profiles set full_name = 'Student A Renamed' where id = auth.uid();
select 'A renamed' t, full_name, role from profiles where id = auth.uid();

-- practice attempt: 10 easy PF questions
select start_attempt('00000000-0000-0000-0000-0000000000c1', 'practice',
  (select id from course_sections where slug='programming-fundamentals'), 'easy', 10, null) as practice_id \gset
select 'practice questions' t, count(*), count(distinct difficulty) as diffs, min(section_name) from get_attempt_questions(:'practice_id');
-- answer first 5 with the right answer (looked up as superuser below is impossible here, so answer option 0 everywhere)
select save_answer(:'practice_id', question_id, 0::smallint) from get_attempt_questions(:'practice_id') where pos <= 5;
\set ON_ERROR_STOP 0
select 'review before submit (must be empty)' t, count(*) from get_attempt_review(:'practice_id');
\set ON_ERROR_STOP 1
select 'submit' t, submit_attempt(:'practice_id', '{}'::jsonb);
select 'review after submit' t, count(*), count(*) filter (where selected_index is not null) answered, count(*) filter (where is_correct) correct from get_attempt_review(:'practice_id');
select 'resubmit is idempotent' t, submit_attempt(:'practice_id', '{}'::jsonb);
select save_answer(:'practice_id', question_id, 1::smallint) from get_attempt_questions(:'practice_id') limit 1;
select 'answers unchanged after submit' t, count(*) filter (where selected_index = 1) from attempt_answers where attempt_id = :'practice_id';

-- mock attempt
select start_attempt('00000000-0000-0000-0000-0000000000c1', 'mock', null, null, 60, 120) as mock_id \gset
select 'mock total' t, count(*) from get_attempt_questions(:'mock_id');
select section_name, count(*), string_agg(difficulty, ',' order by difficulty) from get_attempt_questions(:'mock_id') group by section_name order by 1;
select 'mock submit with answers map' t, submit_attempt(:'mock_id', (select jsonb_object_agg(question_id, 2) from get_attempt_questions(:'mock_id')));
select 'A summary' t, attempts, mock_attempts, questions_answered, avg_score from v_student_summary;
select 'A section stats rows' t, count(*) from v_section_stats;

-- ===== Student B (department without the course) =====
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
select 'B courses' t, count(*) from courses;
select 'B questions' t, count(*) from questions;
select 'B sees attempts of A' t, count(*) from attempts;
\set ON_ERROR_STOP 0
select start_attempt('00000000-0000-0000-0000-0000000000c1', 'practice', null, null, 5, null);
select 'B reviews A attempt' t, count(*) from get_attempt_review(:'practice_id');
select 'B reads A attempt questions' t, count(*) from get_attempt_questions(:'mock_id');
select 'B submits A attempt' t, submit_attempt(:'mock_id', '{}');
\set ON_ERROR_STOP 1

-- ===== self signup (no role) =====
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005';
select 'self-signup courses/profiles' t, (select count(*) from courses), (select count(*) from profiles), (select count(*) from v_student_summary);

-- ===== Focal person CS =====
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
select 'focal sees students' t, string_agg(full_name, ', ') from v_student_summary;
select 'focal profiles' t, count(*) from profiles;
select 'focal attempts' t, count(*) from attempts;
select 'focal review A' t, count(*) from get_attempt_review(:'practice_id');
select 'focal dept summary' t, department_name, students, attempts from v_department_summary order by 2;
select 'focal dept section stats' t, count(*) from v_department_section_stats;
\set ON_ERROR_STOP 0
insert into universities (name) values ('Focal Uni');
update profiles set department_id = '00000000-0000-0000-0000-0000000000d2' where id = '00000000-0000-0000-0000-000000000003';
\set ON_ERROR_STOP 1
update profiles set roll_no = 'CS-001' where id = '00000000-0000-0000-0000-000000000003';
update profiles set roll_no = 'HACK' where id = '00000000-0000-0000-0000-000000000004';
select 'focal edits' t, full_name, roll_no from profiles where role='student';

-- ===== Admin =====
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
select 'admin students' t, count(*) from v_student_summary;
select 'admin profiles' t, count(*) from profiles;
insert into universities (name) values ('Admin Uni');
select 'admin unis' t, count(*) from universities;
insert into course_sections (course_id, slug, name) values ('00000000-0000-0000-0000-0000000000c1', 'new-sec', 'New Section');
insert into questions (course_id, section_id, difficulty, question, options, correct_index) select course_id, id, 'easy', 'Admin Q?', '["a","b"]', 1 from course_sections where slug='new-sec';
select 'admin question count' t, count(*) from questions;
select 'admin question counts view' t, sum(questions) from v_question_counts;

-- ===== Second pass: question pools, topics, leaderboard, Part B =====
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
select 'A topic stats rows' t, count(*) > 0 as has_rows from v_topic_stats;
-- unseen: none of the questions A has already had in submitted tests
select start_attempt('00000000-0000-0000-0000-0000000000c1', 'practice', null, null, 150, null, 'unseen') as unseen_id \gset
select 'unseen overlaps seen (must be 0)' t, count(*) from get_attempt_questions(:'unseen_id') g
  where g.question_id in (select aa.question_id from attempt_answers aa join attempts a on a.id = aa.attempt_id
                          where a.student_id = auth.uid() and a.submitted_at is not null);
-- 'all' puts unseen first: a 10-question PF easy set must avoid the 10 seen PF-easy questions while unseen ones remain
select start_attempt('00000000-0000-0000-0000-0000000000c1', 'practice',
  (select id from course_sections where slug='programming-fundamentals'), 'easy', 5, null, 'all') as all_id \gset
select 'all: seen questions picked while unseen remain (must be 0)' t, count(*) from get_attempt_questions(:'all_id') g
  where g.question_id in (select question_id from attempt_answers where attempt_id = :'practice_id');
-- mistakes: exactly the questions whose latest submitted answer is wrong or skipped
select count(*) as expected_mistakes from (
  select distinct on (aa.question_id) aa.question_id, aa.is_correct
  from attempt_answers aa join attempts a on a.id = aa.attempt_id
  where a.student_id = auth.uid() and a.submitted_at is not null
  order by aa.question_id, a.submitted_at desc) x where not coalesce(is_correct, false) \gset
select start_attempt('00000000-0000-0000-0000-0000000000c1', 'practice', null, null, 150, null, 'mistakes') as mist_id \gset
select 'mistakes pool size' t, count(*) as got, :expected_mistakes as expected from get_attempt_questions(:'mist_id');
-- answer every mistake correctly (looked up via review after submit is impossible before; use superuser check later)
\set ON_ERROR_STOP 0
select start_attempt('00000000-0000-0000-0000-0000000000c1', 'practice',
  (select id from course_sections where slug='web-technologies'), 'hard', 5, null, 'mistakes');
select start_attempt('00000000-0000-0000-0000-0000000000c1', 'practice', null, null, 5, null, 'bogus');
\set ON_ERROR_STOP 1
select 'A leaderboard' t, rank, full_name, tests, is_me from get_department_leaderboard('00000000-0000-0000-0000-0000000000c1');

-- Part B: student A writes and submits
insert into prompt_submissions (task_id, text, word_count) values ('00000000-0000-0000-0000-0000000000f1', 'draft', 1) returning id as sub_id \gset
update prompt_submissions set text = 'Role: you are an analyst...', word_count = 5 where id = :'sub_id';
\set ON_ERROR_STOP 0
update prompt_submissions set total_marks = 100 where id = :'sub_id';
insert into prompt_submissions (task_id, student_id, text) values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000004', 'impersonate');
select grade_prompt_submission(:'sub_id', '{"c1":4,"c2":4,"c3":4,"c4":4,"c5":4}', 'self-graded');
\set ON_ERROR_STOP 1
update prompt_submissions set submitted_at = now(), self_scores = '{"c1":3,"c2":3,"c3":3,"c4":3,"c5":3}' where id = :'sub_id';
update prompt_submissions set text = 'changed after submit' where id = :'sub_id';
select 'A own submission' t, text, word_count, submitted_at is not null as submitted, total_marks from prompt_submissions;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
select 'B sees prompt submissions' t, count(*) from prompt_submissions;
select 'B prompt tasks (no course)' t, count(*) from prompt_tasks;
select 'B leaderboard' t, count(*) from get_department_leaderboard('00000000-0000-0000-0000-0000000000c1');
\set ON_ERROR_STOP 0
insert into prompt_submissions (task_id, text) values ('00000000-0000-0000-0000-0000000000f1', 'no access');
\set ON_ERROR_STOP 1

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000006';
select 'IT focal sees CS submissions' t, count(*) from prompt_submissions;
select 'IT focal sees CS topic stats' t, count(*) from v_department_topic_stats;
\set ON_ERROR_STOP 0
select grade_prompt_submission(:'sub_id', '{"c1":1,"c2":1,"c3":1,"c4":1,"c5":1}', 'wrong dept');
\set ON_ERROR_STOP 1

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
select 'CS focal sees submissions' t, count(*) from prompt_submissions;
select 'CS focal topic rows' t, count(*) > 0 from v_department_topic_stats;
\set ON_ERROR_STOP 0
select grade_prompt_submission(:'sub_id', '{"c1":5,"c2":1,"c3":1,"c4":1,"c5":1}', 'bad level');
update prompt_submissions set total_marks = 99 where id = :'sub_id';
\set ON_ERROR_STOP 1
select 'CS focal grades' t, grade_prompt_submission(:'sub_id', '{"c1":3,"c2":2,"c3":4,"c4":1,"c5":2}', 'Good structure');
select 'graded row' t, scores, total_marks, feedback, graded_by is not null as has_grader from prompt_submissions where id = :'sub_id';

-- ===== anon =====
reset request.jwt.claim.sub;
set role anon;
\set ON_ERROR_STOP 0
select 'anon courses' t, count(*) from courses;
select 'anon profiles' t, count(*) from profiles;
select start_attempt('00000000-0000-0000-0000-0000000000c1');
select 'anon prompts' t, count(*) from prompt_submissions;
select get_department_leaderboard('00000000-0000-0000-0000-0000000000c1');
