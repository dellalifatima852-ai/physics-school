-- ========== TABLES ==========
create table levels (
  id int primary key,
  name text not null
);

create table terms (
  id int primary key,
  number int not null
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'student' check (role in ('student','teacher','admin')),
  level_id int references levels(id),
  xp int not null default 0,
  created_at timestamptz default now()
);

create table lessons (
  id bigint generated always as identity primary key,
  level_id int not null references levels(id),
  term_id int not null references terms(id),
  title text not null,
  description text,
  video_url text,
  notes text,
  position int default 0,
  created_at timestamptz default now()
);

create table quizzes (
  id bigint generated always as identity primary key,
  lesson_id bigint not null references lessons(id) on delete cascade,
  title text not null
);

create table questions (
  id bigint generated always as identity primary key,
  quiz_id bigint not null references quizzes(id) on delete cascade,
  text text not null,
  options jsonb not null,          -- ["answer A","answer B","answer C"]
  correct_answer text not null
);

create table quiz_attempts (
  id bigint generated always as identity primary key,
  student_id uuid not null references profiles(id) on delete cascade,
  quiz_id bigint not null references quizzes(id) on delete cascade,
  score int not null,
  created_at timestamptz default now()
);

create table lesson_progress (
  student_id uuid not null references profiles(id) on delete cascade,
  lesson_id bigint not null references lessons(id) on delete cascade,
  completed boolean default false,
  watched_at timestamptz default now(),
  primary key (student_id, lesson_id)
);

create table experiments (
  id bigint generated always as identity primary key,
  level_id int not null references levels(id),
  term_id int not null references terms(id),
  title text not null,
  description text
);

create table recipes (
  id bigint generated always as identity primary key,
  experiment_id bigint not null references experiments(id) on delete cascade,
  item_a text not null,
  item_b text,
  tool text,
  result text not null,
  explanation text
);

-- ========== START DATA ==========
insert into levels values (1,'1st year'),(2,'2nd year'),(3,'3rd year'),(4,'4th year');
insert into terms values (1,1),(2,2),(3,3);

-- ========== AUTO-CREATE PROFILE WHEN A STUDENT SIGNS UP ==========
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function handle_new_user();

-- ========== HELPER FUNCTIONS ==========
create function is_teacher() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('teacher','admin'));
$$;

create function my_level() returns int
language sql security definer set search_path = public stable as $$
  select level_id from profiles where id = auth.uid();
$$;

-- ========== SECURITY (ROW LEVEL SECURITY) ==========
alter table levels          enable row level security;
alter table terms           enable row level security;
alter table profiles        enable row level security;
alter table lessons         enable row level security;
alter table quizzes         enable row level security;
alter table questions       enable row level security;
alter table quiz_attempts   enable row level security;
alter table lesson_progress enable row level security;
alter table experiments     enable row level security;
alter table recipes         enable row level security;

-- levels and terms: any logged-in user can read
create policy "read levels" on levels for select to authenticated using (true);
create policy "read terms"  on terms  for select to authenticated using (true);

-- profiles: a student sees only their own, a teacher sees all
create policy "read own profile" on profiles for select to authenticated
  using (id = auth.uid() or is_teacher());
create policy "teacher edits profiles" on profiles for update to authenticated
  using (is_teacher()) with check (is_teacher());

-- lessons: student sees only their level, teacher manages all
create policy "read lessons of my level" on lessons for select to authenticated
  using (level_id = my_level() or is_teacher());
create policy "teacher manages lessons" on lessons for all to authenticated
  using (is_teacher()) with check (is_teacher());

-- quizzes
create policy "read quizzes of my level" on quizzes for select to authenticated
  using (exists (select 1 from lessons l where l.id = lesson_id and (l.level_id = my_level() or is_teacher())));
create policy "teacher manages quizzes" on quizzes for all to authenticated
  using (is_teacher()) with check (is_teacher());

-- questions
create policy "read questions of my level" on questions for select to authenticated
  using (exists (
    select 1 from quizzes q join lessons l on l.id = q.lesson_id
    where q.id = quiz_id and (l.level_id = my_level() or is_teacher())));
create policy "teacher manages questions" on questions for all to authenticated
  using (is_teacher()) with check (is_teacher());

-- quiz attempts: student writes and reads only their own
create policy "student adds own attempt" on quiz_attempts for insert to authenticated
  with check (student_id = auth.uid());
create policy "read own attempts" on quiz_attempts for select to authenticated
  using (student_id = auth.uid() or is_teacher());

-- lesson progress: student manages only their own
create policy "own progress" on lesson_progress for all to authenticated
  using (student_id = auth.uid() or is_teacher())
  with check (student_id = auth.uid());

-- experiments and recipes
create policy "read experiments of my level" on experiments for select to authenticated
  using (level_id = my_level() or is_teacher());
create policy "teacher manages experiments" on experiments for all to authenticated
  using (is_teacher()) with check (is_teacher());

create policy "read recipes of my level" on recipes for select to authenticated
  using (exists (select 1 from experiments e where e.id = experiment_id and (e.level_id = my_level() or is_teacher())));
create policy "teacher manages recipes" on recipes for all to authenticated
  using (is_teacher()) with check (is_teacher());