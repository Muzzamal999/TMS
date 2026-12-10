-- =====================================================================
-- Skill Prep (NSCT prep) - full database schema
-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run
-- Safe to re-run: it drops and recreates the app objects in "public".
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- clean re-run ----------
drop view if exists public.v_department_summary cascade;
drop view if exists public.v_department_section_stats cascade;
drop view if exists public.v_question_counts cascade;
drop view if exists public.v_student_summary cascade;
drop view if exists public.v_section_stats cascade;
drop function if exists public.start_attempt(uuid, text, uuid, text, int, int);
drop function if exists public.start_attempt(uuid, text, uuid, text, int, int, text);
drop table if exists public.prompt_submissions cascade;
drop table if exists public.prompt_tasks cascade;
drop view if exists public.v_topic_stats cascade;
drop view if exists public.v_department_topic_stats cascade;
drop function if exists public.get_department_leaderboard(uuid);
drop function if exists public.grade_prompt_submission(uuid, jsonb, text);
drop table if exists public.attempt_answers cascade;
drop table if exists public.attempts cascade;
drop table if exists public.questions cascade;
drop table if exists public.topics cascade;
drop table if exists public.resources cascade;
drop table if exists public.enrollments cascade;
drop table if exists public.course_departments cascade;
drop table if exists public.course_sections cascade;
drop table if exists public.courses cascade;
drop table if exists public.profiles cascade;
drop table if exists public.departments cascade;
drop table if exists public.universities cascade;
drop type if exists public.user_role cascade;

create type public.user_role as enum (
  'super_admin', 'university_admin', 'university_focal', 'hod', 'dept_focal', 'teacher', 'student'
);

-- ---------- core tables ----------
create table public.universities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  city text,
  created_at timestamptz not null default now()
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id) on delete cascade,
  name text not null,
  code text,
  -- Degree programme, used to pick NSCT Section II (domain core) questions.
  -- One of: BS CS, BS SE, BS AI, BS DS, BS Cyber Security, BS IT (or anything else)
  program text,
  created_at timestamptz not null default now(),
  unique (university_id, name)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role public.user_role not null default 'student',
  university_id uuid references public.universities(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  roll_no text,
  must_change_password boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.profiles (university_id);
create index on public.profiles (department_id);
create index on public.profiles (role);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text,
  is_published boolean not null default true,
  -- NULL = global/admin-owned (e.g. the shared NSCT course). NOT NULL = owned by that department,
  -- authored by its own teachers, isolated from other departments.
  department_id uuid references public.departments(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.courses (department_id);

create table public.course_sections (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  slug text not null,
  name text not null,
  part text not null default 'core',      -- 'core' (Section I) or 'domain' (Section II)
  program text,                           -- for domain sections: which programme it belongs to
  weight numeric not null default 0,      -- % of the mock test
  description text,
  sort_order int not null default 0,
  unique (course_id, slug)
);

-- A teacher is scoped to exactly one subject (course_section). Added here (after course_sections
-- exists) rather than reordering the whole file around it.
alter table public.profiles add column course_section_id uuid references public.course_sections(id) on delete set null;
create index on public.profiles (course_section_id);
alter table public.profiles add constraint profiles_scope_matches_role check (
  (role = 'super_admin' and university_id is null and department_id is null and course_section_id is null)
  or (role in ('university_admin', 'university_focal') and university_id is not null and department_id is null and course_section_id is null)
  or (role in ('hod', 'dept_focal') and department_id is not null and course_section_id is null)
  or (role = 'teacher' and course_section_id is not null)
  or (role = 'student')
);

-- Topics: a teacher-authored grouping of questions within their one assigned subject.
-- Parallel to (not a replacement for) the free-text questions.topic column used by the
-- existing global NSCT bank.
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.course_sections(id) on delete cascade,
  name text not null,
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (section_id, name)
);
create index on public.topics (section_id);

-- A course assigned to a department: every student in that department gets it.
create table public.course_departments (
  course_id uuid not null references public.courses(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (course_id, department_id)
);

-- Optional individual enrolment (on top of department assignment).
create table public.enrollments (
  course_id uuid not null references public.courses(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  primary key (course_id, student_id)
);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  section_id uuid references public.course_sections(id) on delete set null,
  title text not null,
  kind text not null default 'link' check (kind in ('link', 'video', 'pdf', 'note')),
  url text,
  content text,
  created_at timestamptz not null default now()
);
create index on public.resources (course_id);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  section_id uuid not null references public.course_sections(id) on delete cascade,
  topic text,
  topic_id uuid references public.topics(id) on delete set null,
  -- Bloom's Taxonomy, used by teacher-authored department content. Nullable: the existing
  -- global NSCT bank has no cognitive level set and is displayed as "-".
  cognitive_level text check (cognitive_level in ('L1', 'L2', 'L3', 'L4', 'L5', 'L6')),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  question text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6),
  correct_index smallint not null check (correct_index >= 0),
  explanation text,
  created_at timestamptz not null default now(),
  -- same stem with different options is a different question; exact repeats are rejected
  fingerprint text generated always as (md5(question || '|' || options::text)) stored,
  unique (section_id, fingerprint)
);
create index on public.questions (course_id, section_id, difficulty);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  mode text not null check (mode in ('practice', 'mock')),
  section_id uuid references public.course_sections(id) on delete set null,
  difficulty text,
  source text not null default 'all',     -- practice pool: all | unseen | mistakes
  total int not null default 0,
  correct int not null default 0,
  score numeric(5,2),
  time_limit_minutes int,
  started_at timestamptz not null default now(),
  submitted_at timestamptz
);
create index on public.attempts (student_id, started_at desc);
create index on public.attempts (course_id);

create table public.attempt_answers (
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  position int not null,
  selected_index smallint,
  is_correct boolean,
  primary key (attempt_id, question_id)
);
create index on public.attempt_answers (question_id);

-- ---------- helper functions (security definer: avoid RLS recursion) ----------
create or replace function public.my_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.my_department() returns uuid
language sql stable security definer set search_path = public as $$
  select department_id from public.profiles where id = auth.uid()
$$;

create or replace function public.my_university() returns uuid
language sql stable security definer set search_path = public as $$
  select university_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'super_admin' from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_university_admin_of(uni uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'university_admin' and university_id = uni
                   from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_university_focal_of(uni uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'university_focal' and university_id = uni
                   from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_hod_of(dept uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'hod' and department_id = dept
                   from public.profiles where id = auth.uid()), false)
$$;

-- Kept the name "is_focal_of": it now means the department's dept_focal (the operational
-- role that replaces the old focal_person), so grade_prompt_submission() and every other
-- existing call site need no edit.
create or replace function public.is_focal_of(dept uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'dept_focal' and department_id = dept
                   from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_teacher_of(sec uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'teacher' and course_section_id = sec
                   from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.can_see_student(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select sid = auth.uid()
      or public.is_admin()
      or exists (select 1 from public.profiles p where p.id = sid and public.is_focal_of(p.department_id))
      or exists (select 1 from public.profiles p where p.id = sid and public.is_hod_of(p.department_id))
      or exists (select 1 from public.profiles p
                 join public.departments d on d.id = p.department_id
                 where p.id = sid and (public.is_university_admin_of(d.university_id)
                                    or public.is_university_focal_of(d.university_id)))
$$;

create or replace function public.can_access_course(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or exists (select 1 from public.courses c
                 join public.course_departments cd on cd.course_id = c.id
                 where c.id = cid and c.is_published and cd.department_id = public.my_department())
      or exists (select 1 from public.courses c
                 join public.enrollments e on e.course_id = c.id
                 where c.id = cid and c.is_published and e.student_id = auth.uid())
      -- department-owned course: visible to its own students once published
      or exists (select 1 from public.courses c
                 where c.id = cid and c.department_id is not null and c.is_published
                   and c.department_id = public.my_department())
      -- department-owned course: visible (incl. unpublished drafts) to its own hod/dept_focal for oversight/management
      or exists (select 1 from public.courses c
                 where c.id = cid and c.department_id is not null
                   and (public.is_hod_of(c.department_id) or public.is_focal_of(c.department_id)))
      -- a teacher can access the course that owns their one assigned subject
      or exists (select 1 from public.courses c
                 join public.course_sections cs on cs.course_id = c.id
                 where c.id = cid and public.is_teacher_of(cs.id))
      -- university_admin/university_focal: oversight of any department-owned course in their university
      or exists (select 1 from public.courses c
                 join public.departments d on d.id = c.department_id
                 where c.id = cid and c.department_id is not null
                   and (public.is_university_admin_of(d.university_id) or public.is_university_focal_of(d.university_id)))
$$;

-- ---------- new auth user -> profile ----------
-- Role and department come from app_metadata, which only the service role can set,
-- so a public sign-up can never make itself an admin or focal person.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role, university_id, department_id, course_section_id, roll_no, must_change_password)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce((new.raw_app_meta_data->>'role')::public.user_role, 'student'),
    nullif(new.raw_app_meta_data->>'university_id', '')::uuid,
    nullif(new.raw_app_meta_data->>'department_id', '')::uuid,
    nullif(new.raw_app_meta_data->>'course_section_id', '')::uuid,
    new.raw_user_meta_data->>'roll_no',
    coalesce((new.raw_app_meta_data->>'must_change_password')::boolean, true)
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- privileges (explicit, so it works whatever the project's defaults are) ----------
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- ---------- row level security ----------
alter table public.universities enable row level security;
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.course_sections enable row level security;
alter table public.topics enable row level security;
alter table public.course_departments enable row level security;
alter table public.enrollments enable row level security;
alter table public.resources enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_answers enable row level security;

-- universities / departments: everyone signed in can read names; only admin writes
create policy uni_read on public.universities for select to authenticated using (true);
create policy uni_admin on public.universities for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy dept_read on public.departments for select to authenticated using (true);
create policy dept_admin on public.departments for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- a university_admin creates/manages departments within their own university
create policy dept_university_admin on public.departments for all to authenticated
  using (public.is_university_admin_of(university_id))
  with check (public.is_university_admin_of(university_id));

-- profiles: self, focal person of the same department, admin
create policy profile_read on public.profiles for select to authenticated using (public.can_see_student(id));
create policy profile_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profile_admin on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy profile_focal_update on public.profiles for update to authenticated
  using (role = 'student' and public.is_focal_of(department_id))
  with check (role = 'student' and public.is_focal_of(department_id));
-- an hod oversees (can update) the dept_focal and student rows in their own department
create policy profile_hod_update on public.profiles for update to authenticated
  using (role in ('dept_focal', 'student') and public.is_hod_of(department_id))
  with check (role in ('dept_focal', 'student') and public.is_hod_of(department_id));
-- a university_admin manages every profile scoped to their own university (directly via
-- university_id, or transitively via a department that belongs to their university)
create policy profile_university_admin_all on public.profiles for all to authenticated
  using (public.is_university_admin_of(university_id)
         or exists (select 1 from public.departments d where d.id = department_id and public.is_university_admin_of(d.university_id)))
  with check (public.is_university_admin_of(university_id)
         or exists (select 1 from public.departments d where d.id = department_id and public.is_university_admin_of(d.university_id)));
-- Users may only change these columns on their own row (role/scope are locked).
revoke update on public.profiles from authenticated;
grant update (full_name, roll_no, must_change_password) on public.profiles to authenticated;

-- courses and content: visible when the course is assigned to you; admin writes
create policy course_read on public.courses for select to authenticated using (public.can_access_course(id));
create policy course_admin on public.courses for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- a dept_focal owns (creates/edits) their own department's own courses
create policy course_dept_focal on public.courses for all to authenticated
  using (department_id is not null and public.is_focal_of(department_id))
  with check (department_id is not null and public.is_focal_of(department_id));

create policy section_read on public.course_sections for select to authenticated using (public.can_access_course(course_id));
create policy section_admin on public.course_sections for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy section_dept_focal on public.course_sections for all to authenticated
  using (exists (select 1 from public.courses c where c.id = course_id and c.department_id is not null and public.is_focal_of(c.department_id)))
  with check (exists (select 1 from public.courses c where c.id = course_id and c.department_id is not null and public.is_focal_of(c.department_id)));

create policy resource_read on public.resources for select to authenticated using (public.can_access_course(course_id));
create policy resource_admin on public.resources for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy resource_dept_focal on public.resources for all to authenticated
  using (exists (select 1 from public.courses c where c.id = course_id and c.department_id is not null and public.is_focal_of(c.department_id)))
  with check (exists (select 1 from public.courses c where c.id = course_id and c.department_id is not null and public.is_focal_of(c.department_id)));

-- topics: visible wherever the owning course is; teacher manages their own subject's topics,
-- dept_focal manages topics across their whole department's own courses (oversight/cleanup)
create policy topic_read on public.topics for select to authenticated
  using (public.can_access_course((select course_id from public.course_sections where id = section_id)));
create policy topic_teacher on public.topics for all to authenticated
  using (public.is_teacher_of(section_id))
  with check (public.is_teacher_of(section_id));
create policy topic_dept_focal on public.topics for all to authenticated
  using (exists (select 1 from public.course_sections cs join public.courses c on c.id = cs.course_id
                 where cs.id = section_id and c.department_id is not null and public.is_focal_of(c.department_id)))
  with check (exists (select 1 from public.course_sections cs join public.courses c on c.id = cs.course_id
                 where cs.id = section_id and c.department_id is not null and public.is_focal_of(c.department_id)));

create policy cd_read on public.course_departments for select to authenticated
  using (public.is_admin() or department_id = public.my_department());
create policy cd_admin on public.course_departments for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy enr_read on public.enrollments for select to authenticated using (public.can_see_student(student_id));
create policy enr_admin on public.enrollments for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- questions: students may read the question text but never the answer key columns.
create policy question_read on public.questions for select to authenticated using (public.can_access_course(course_id));
create policy question_admin on public.questions for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- teacher manages questions in their own subject only; dept_focal across their whole department
create policy question_teacher on public.questions for all to authenticated
  using (public.is_teacher_of(section_id))
  with check (public.is_teacher_of(section_id));
create policy question_dept_focal on public.questions for all to authenticated
  using (exists (select 1 from public.courses c where c.id = course_id and c.department_id is not null and public.is_focal_of(c.department_id)))
  with check (exists (select 1 from public.courses c where c.id = course_id and c.department_id is not null and public.is_focal_of(c.department_id)));
revoke select on public.questions from authenticated, anon;
grant select (id, course_id, section_id, topic, topic_id, cognitive_level, difficulty, question, options, created_at, fingerprint) on public.questions to authenticated;
grant insert, update, delete on public.questions to authenticated; -- still limited by RLS above

-- attempts: read own / department / all; writes only via the functions below
create policy attempt_read on public.attempts for select to authenticated using (public.can_see_student(student_id));
create policy attempt_admin_delete on public.attempts for delete to authenticated using (public.is_admin());
create policy answer_read on public.attempt_answers for select to authenticated
  using (exists (select 1 from public.attempts a where a.id = attempt_id and public.can_see_student(a.student_id)));

-- ---------- test engine (security definer RPCs) ----------

-- Start a practice or mock test. Returns the new attempt id.
--   practice: p_count questions, optionally filtered by section and difficulty.
--             p_source 'all'      = questions the student has not seen come first, then the rest at random
--             p_source 'unseen'   = only questions the student has never had in a submitted test
--             p_source 'mistakes' = questions whose latest submitted answer was wrong or skipped
--   mock:     NSCT-style paper. Questions per section follow course_sections.weight
--             (core sections for everyone + domain sections that match the student's programme).
create or replace function public.start_attempt(
  p_course uuid,
  p_mode text default 'practice',
  p_section uuid default null,
  p_difficulty text default null,
  p_count int default 10,
  p_time_limit int default null,
  p_source text default 'all'
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_attempt uuid;
  v_program text;
  v_total int;
  s record;
  v_n int;
  v_pos int := 0;
  q record;
  v_has_domain boolean;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if not public.can_access_course(p_course) then raise exception 'You are not enrolled in this course'; end if;
  if p_mode not in ('practice', 'mock') then raise exception 'Invalid mode'; end if;
  p_count := greatest(1, least(coalesce(p_count, 10), 150));
  if p_difficulty = '' or p_difficulty = 'mixed' then p_difficulty := null; end if;
  p_source := coalesce(nullif(p_source, ''), 'all');
  if p_source not in ('all', 'unseen', 'mistakes') then raise exception 'Invalid question source'; end if;
  if p_mode = 'mock' then p_source := 'all'; end if;

  insert into public.attempts (student_id, course_id, mode, section_id, difficulty, source, time_limit_minutes)
  values (auth.uid(), p_course, p_mode, case when p_mode = 'practice' then p_section end,
          case when p_mode = 'practice' then p_difficulty end, p_source, p_time_limit)
  returning id into v_attempt;

  if p_mode = 'practice' then
    for q in
      with mine as (
        select aa.question_id, aa.is_correct,
               row_number() over (partition by aa.question_id order by a.submitted_at desc) as rn
        from public.attempt_answers aa
        join public.attempts a on a.id = aa.attempt_id
        where a.student_id = auth.uid() and a.submitted_at is not null and a.course_id = p_course
      ), latest as (
        select question_id, coalesce(is_correct, false) as ok from mine where rn = 1
      )
      select qq.id from public.questions qq
      left join latest l on l.question_id = qq.id
      where qq.course_id = p_course
        and (p_section is null or qq.section_id = p_section)
        and (p_difficulty is null or qq.difficulty = p_difficulty)
        and (p_source <> 'unseen' or l.question_id is null)
        and (p_source <> 'mistakes' or (l.question_id is not null and not l.ok))
      order by (l.question_id is not null), random()
      limit p_count
    loop
      v_pos := v_pos + 1;
      insert into public.attempt_answers (attempt_id, question_id, position) values (v_attempt, q.id, v_pos);
    end loop;
  else
    select d.program into v_program
    from public.profiles p left join public.departments d on d.id = p.department_id
    where p.id = auth.uid();

    select exists (select 1 from public.course_sections
                   where course_id = p_course and part = 'domain' and program = v_program)
      into v_has_domain;

    for s in
      select * from public.course_sections cs
      where cs.course_id = p_course
        and (cs.part = 'core'
             or (cs.part = 'domain' and v_has_domain and cs.program = v_program))
      order by cs.sort_order
    loop
      if s.weight > 0 then
        v_n := greatest(1, round(p_count * s.weight / 100.0));
      else
        v_n := greatest(1, p_count / greatest(1, (select count(*) from public.course_sections where course_id = p_course and part = 'core')));
      end if;
      -- balanced difficulty: roughly 30% easy, 40% medium, 30% hard (random within)
      for q in
        select id from (
          select id, difficulty,
                 row_number() over (partition by difficulty order by random()) rn
          from public.questions where section_id = s.id
        ) x
        order by (rn::numeric / case difficulty when 'medium' then 4 else 3 end), random()
        limit v_n
      loop
        v_pos := v_pos + 1;
        insert into public.attempt_answers (attempt_id, question_id, position) values (v_attempt, q.id, v_pos);
      end loop;
    end loop;
  end if;

  select count(*) into v_total from public.attempt_answers where attempt_id = v_attempt;
  if v_total = 0 then
    delete from public.attempts where id = v_attempt;
    if p_source = 'mistakes' then
      raise exception 'No mistakes to retry here yet. Questions you get wrong in submitted tests appear in this pool.';
    elsif p_source = 'unseen' then
      raise exception 'You have already seen every question for this selection. Choose "All questions" or another section.';
    end if;
    raise exception 'No questions available for this selection';
  end if;
  update public.attempts set total = v_total where id = v_attempt;
  return v_attempt;
end $$;

-- Questions of an attempt WITHOUT the answer key (for taking the test).
create or replace function public.get_attempt_questions(p_attempt uuid)
returns table (question_id uuid, pos int, section_name text, topic text, difficulty text,
               question text, options jsonb, selected_index smallint)
language sql stable security definer set search_path = public as $$
  select q.id, aa.position, cs.name, q.topic, q.difficulty, q.question, q.options, aa.selected_index
  from public.attempt_answers aa
  join public.attempts a on a.id = aa.attempt_id
  join public.questions q on q.id = aa.question_id
  join public.course_sections cs on cs.id = q.section_id
  where aa.attempt_id = p_attempt and a.student_id = auth.uid()
  order by aa.position
$$;

-- Save one answer while the test is in progress (lets a student resume later).
create or replace function public.save_answer(p_attempt uuid, p_question uuid, p_selected smallint)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.attempt_answers aa set selected_index = p_selected
  from public.attempts a
  where a.id = aa.attempt_id and aa.attempt_id = p_attempt and aa.question_id = p_question
    and a.student_id = auth.uid() and a.submitted_at is null;
end $$;

-- Submit and score. p_answers is {"<question_id>": <selected index>, ...}
create or replace function public.submit_attempt(p_attempt uuid, p_answers jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  a public.attempts;
  v_correct int;
  v_total int;
begin
  select * into a from public.attempts where id = p_attempt for update;
  if a.id is null or a.student_id <> auth.uid() then raise exception 'Attempt not found'; end if;
  if a.submitted_at is not null then
    return jsonb_build_object('total', a.total, 'correct', a.correct, 'score', a.score);
  end if;

  update public.attempt_answers aa
     set selected_index = coalesce((p_answers->>aa.question_id::text)::smallint, aa.selected_index)
   where aa.attempt_id = p_attempt;

  update public.attempt_answers aa
     set is_correct = (aa.selected_index is not null and aa.selected_index = q.correct_index)
    from public.questions q
   where q.id = aa.question_id and aa.attempt_id = p_attempt;

  select count(*), count(*) filter (where is_correct) into v_total, v_correct
  from public.attempt_answers where attempt_id = p_attempt;

  update public.attempts
     set total = v_total, correct = v_correct,
         score = case when v_total > 0 then round(100.0 * v_correct / v_total, 2) else 0 end,
         submitted_at = now()
   where id = p_attempt;

  return jsonb_build_object('total', v_total, 'correct', v_correct,
    'score', case when v_total > 0 then round(100.0 * v_correct / v_total, 2) else 0 end);
end $$;

-- Review with answer key: only after submission, for the student, their focal person, or admin.
create or replace function public.get_attempt_review(p_attempt uuid)
returns table (question_id uuid, pos int, section_name text, topic text, difficulty text,
               question text, options jsonb, selected_index smallint, correct_index smallint,
               is_correct boolean, explanation text)
language sql stable security definer set search_path = public as $$
  select q.id, aa.position, cs.name, q.topic, q.difficulty, q.question, q.options,
         aa.selected_index, q.correct_index, aa.is_correct, q.explanation
  from public.attempt_answers aa
  join public.attempts a on a.id = aa.attempt_id
  join public.questions q on q.id = aa.question_id
  join public.course_sections cs on cs.id = q.section_id
  where aa.attempt_id = p_attempt and a.submitted_at is not null
    and public.can_see_student(a.student_id)
  order by aa.position
$$;

grant execute on function public.start_attempt(uuid, text, uuid, text, int, int, text) to authenticated;
grant execute on function public.get_attempt_questions(uuid) to authenticated;
grant execute on function public.save_answer(uuid, uuid, smallint) to authenticated;
grant execute on function public.submit_attempt(uuid, jsonb) to authenticated;
grant execute on function public.get_attempt_review(uuid) to authenticated;
revoke execute on function public.start_attempt(uuid, text, uuid, text, int, int, text) from public, anon;
revoke execute on function public.get_attempt_questions(uuid) from public, anon;
revoke execute on function public.save_answer(uuid, uuid, smallint) from public, anon;
revoke execute on function public.submit_attempt(uuid, jsonb) from public, anon;
revoke execute on function public.get_attempt_review(uuid) from public, anon;

-- ---------- tracking views (security_invoker: the caller's RLS applies) ----------

-- Accuracy per student x section x difficulty (submitted attempts only)
create view public.v_section_stats with (security_invoker = on) as
select a.student_id,
       p.department_id,
       a.course_id,
       q.section_id,
       cs.name as section_name,
       cs.part,
       cs.sort_order,
       q.difficulty,
       count(*)::int as answered,
       count(*) filter (where aa.is_correct)::int as correct
from public.attempt_answers aa
join public.attempts a on a.id = aa.attempt_id and a.submitted_at is not null
join public.profiles p on p.id = a.student_id
join public.questions q on q.id = aa.question_id
join public.course_sections cs on cs.id = q.section_id
group by a.student_id, p.department_id, a.course_id, q.section_id, cs.name, cs.part, cs.sort_order, q.difficulty;

-- One row per student with headline numbers
create view public.v_student_summary with (security_invoker = on) as
select p.id as student_id,
       p.full_name,
       p.email,
       p.roll_no,
       p.department_id,
       d.name as department_name,
       d.university_id,
       u.name as university_name,
       p.created_at,
       count(a.id) filter (where a.submitted_at is not null)::int as attempts,
       count(a.id) filter (where a.submitted_at is not null and a.mode = 'mock')::int as mock_attempts,
       round(avg(a.score) filter (where a.submitted_at is not null), 1) as avg_score,
       max(a.score) filter (where a.submitted_at is not null and a.mode = 'mock') as best_mock,
       coalesce(sum(a.total) filter (where a.submitted_at is not null), 0)::int as questions_answered,
       coalesce(sum(a.correct) filter (where a.submitted_at is not null), 0)::int as questions_correct,
       max(a.submitted_at) as last_active
from public.profiles p
left join public.departments d on d.id = p.department_id
left join public.universities u on u.id = d.university_id
left join public.attempts a on a.student_id = p.id
where p.role = 'student'
group by p.id, d.name, d.university_id, u.name;

-- One row per department
create view public.v_department_summary with (security_invoker = on) as
select d.id as department_id,
       d.name as department_name,
       d.code,
       d.program,
       u.id as university_id,
       u.name as university_name,
       count(s.student_id)::int as students,
       count(s.student_id) filter (where s.attempts > 0)::int as active_students,
       coalesce(sum(s.attempts), 0)::int as attempts,
       round(avg(s.avg_score), 1) as avg_score,
       max(s.last_active) as last_active
from public.departments d
join public.universities u on u.id = d.university_id
left join public.v_student_summary s on s.department_id = d.id
group by d.id, u.id;

-- Accuracy per department x section x difficulty (for heatmaps; small result set)
create view public.v_department_section_stats with (security_invoker = on) as
select department_id, course_id, section_id, section_name, part, sort_order, difficulty,
       sum(answered)::int as answered, sum(correct)::int as correct,
       count(distinct student_id)::int as students
from public.v_section_stats
group by department_id, course_id, section_id, section_name, part, sort_order, difficulty;

-- Question counts per section and difficulty (avoids downloading the bank just to count it)
create view public.v_question_counts with (security_invoker = on) as
select course_id, section_id, difficulty, count(*)::int as questions
from public.questions
group by course_id, section_id, difficulty;

revoke all on public.v_section_stats, public.v_student_summary, public.v_department_summary,
           public.v_department_section_stats, public.v_question_counts from anon, authenticated;
grant select on public.v_section_stats, public.v_student_summary, public.v_department_summary,
                public.v_department_section_stats, public.v_question_counts to authenticated;
grant select on public.v_section_stats, public.v_student_summary, public.v_department_summary,
                public.v_department_section_stats, public.v_question_counts to service_role;

-- =====================================================================
-- Topic-level tracking
-- =====================================================================
create view public.v_topic_stats with (security_invoker = on) as
select a.student_id,
       p.department_id,
       a.course_id,
       cs.name as section_name,
       coalesce(q.topic, 'General') as topic,
       count(*)::int as answered,
       count(*) filter (where aa.is_correct)::int as correct
from public.attempt_answers aa
join public.attempts a on a.id = aa.attempt_id and a.submitted_at is not null
join public.profiles p on p.id = a.student_id
join public.questions q on q.id = aa.question_id
join public.course_sections cs on cs.id = q.section_id
group by a.student_id, p.department_id, a.course_id, cs.name, coalesce(q.topic, 'General');

create view public.v_department_topic_stats with (security_invoker = on) as
select department_id, course_id, section_name, topic,
       sum(answered)::int as answered, sum(correct)::int as correct,
       count(distinct student_id)::int as students
from public.v_topic_stats
group by department_id, course_id, section_name, topic;

revoke all on public.v_topic_stats, public.v_department_topic_stats from anon, authenticated;
grant select on public.v_topic_stats, public.v_department_topic_stats to authenticated, service_role;

-- =====================================================================
-- Department leaderboard (students see their own department only)
-- =====================================================================
create or replace function public.get_department_leaderboard(p_course uuid)
returns table (rank int, student_id uuid, full_name text, best_mock numeric, avg_score numeric, tests int, is_me boolean)
language sql stable security definer set search_path = public as $$
  with stats as (
    select p.id, p.full_name,
           max(a.score) filter (where a.mode = 'mock') as best_mock,
           round(avg(a.score), 1) as avg_score,
           count(a.id)::int as tests
    from public.profiles p
    join public.attempts a on a.student_id = p.id and a.course_id = p_course and a.submitted_at is not null
    where p.role = 'student'
      and public.my_department() is not null
      and p.department_id = public.my_department()
      and public.can_access_course(p_course)
    group by p.id, p.full_name
  ), ranked as (
    select (rank() over (order by best_mock desc nulls last, avg_score desc nulls last, tests desc))::int as rk, *
    from stats
  )
  select rk, id, full_name, best_mock, avg_score, tests, id = auth.uid()
  from ranked
  where rk <= 10 or id = auth.uid()
  order by rk, full_name
$$;
revoke execute on function public.get_department_leaderboard(uuid) from public, anon;
grant execute on function public.get_department_leaderboard(uuid) to authenticated;

-- =====================================================================
-- NSCT Part B: prompt-writing practice
-- Rubric: C1 knowledge application & abstraction (20), C2 problem identification & formulation (25),
--         C3 design & evaluation (25), C4 tools, techniques & limitations (20), C5 prompt craft & verifiability (10).
--         Each criterion is scored at level 0-4; marks = weight * level / 4 (total out of 100).
-- =====================================================================
create table public.prompt_tasks (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  scenario text not null,
  time_limit_minutes int not null default 30,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (course_id, title)
);

create table public.prompt_submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.prompt_tasks(id) on delete cascade,
  student_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  text text not null default '',
  word_count int not null default 0,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  self_scores jsonb,            -- {"c1":0-4,...,"c5":0-4} student's own assessment
  scores jsonb,                 -- grader levels {"c1":0-4,...}
  total_marks numeric(5,2),
  feedback text,
  graded_by uuid references public.profiles(id) on delete set null,
  graded_at timestamptz
);
create index on public.prompt_submissions (student_id);
create index on public.prompt_submissions (task_id);

alter table public.prompt_tasks enable row level security;
alter table public.prompt_submissions enable row level security;

grant select, insert, update, delete on public.prompt_tasks to authenticated;
grant all on public.prompt_tasks, public.prompt_submissions to service_role;
revoke all on public.prompt_tasks, public.prompt_submissions from anon;

create policy ptask_read on public.prompt_tasks for select to authenticated using (public.can_access_course(course_id));
create policy ptask_admin on public.prompt_tasks for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- students write their own drafts; grader columns can only be set through grade_prompt_submission()
revoke all on public.prompt_submissions from authenticated;
grant select, delete on public.prompt_submissions to authenticated;
grant insert (task_id, text, word_count, self_scores) on public.prompt_submissions to authenticated;
grant update (text, word_count, submitted_at, self_scores) on public.prompt_submissions to authenticated;

create policy psub_read on public.prompt_submissions for select to authenticated using (public.can_see_student(student_id));
create policy psub_insert on public.prompt_submissions for insert to authenticated
  with check (student_id = auth.uid()
              and exists (select 1 from public.prompt_tasks t where t.id = task_id and public.can_access_course(t.course_id)));
create policy psub_update_draft on public.prompt_submissions for update to authenticated
  using (student_id = auth.uid() and submitted_at is null)
  with check (student_id = auth.uid());
create policy psub_delete on public.prompt_submissions for delete to authenticated
  using ((student_id = auth.uid() and submitted_at is null) or public.is_admin());

-- Grade a submitted prompt. Only the admin or the focal person of the student's department.
create or replace function public.grade_prompt_submission(p_id uuid, p_levels jsonb, p_feedback text default null)
returns numeric
language plpgsql security definer set search_path = public as $$
declare
  v_student uuid;
  v_submitted timestamptz;
  v_dept uuid;
  v_total numeric := 0;
  k text;
  w numeric;
  lvl int;
  v_clean jsonb := '{}'::jsonb;
begin
  select s.student_id, s.submitted_at, p.department_id into v_student, v_submitted, v_dept
  from public.prompt_submissions s join public.profiles p on p.id = s.student_id
  where s.id = p_id;
  if v_student is null then raise exception 'Submission not found'; end if;
  if not (public.is_admin() or public.is_focal_of(v_dept)) then
    raise exception 'You can only grade submissions from your own department';
  end if;
  if v_submitted is null then raise exception 'This prompt has not been submitted yet'; end if;
  for k, w in select * from (values ('c1', 20::numeric), ('c2', 25), ('c3', 25), ('c4', 20), ('c5', 10)) as t(k, w) loop
    lvl := (p_levels->>k)::int;
    if lvl is null or lvl < 0 or lvl > 4 then raise exception 'Level for % must be 0-4', k; end if;
    v_clean := v_clean || jsonb_build_object(k, lvl);
    v_total := v_total + w * lvl / 4.0;
  end loop;
  update public.prompt_submissions
     set scores = v_clean, total_marks = round(v_total, 2), feedback = nullif(trim(p_feedback), ''),
         graded_by = auth.uid(), graded_at = now()
   where id = p_id;
  return round(v_total, 2);
end $$;
revoke execute on function public.grade_prompt_submission(uuid, jsonb, text) from public, anon;
grant execute on function public.grade_prompt_submission(uuid, jsonb, text) to authenticated;
