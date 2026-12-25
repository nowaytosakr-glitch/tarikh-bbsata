-- ============================================================
-- منصة «تعلم التاريخ الوطني ببساطة» — مخطط قاعدة البيانات (Supabase / Postgres)
-- الإصدار: 1 — ٢٦ ديسمبر ٢٠٢٦
-- التشغيل: الصق الملف كله في Supabase → SQL Editor → Run.
-- ترتيب التنفيذ: الجداول → الفهارس → دالة التحديث → تفعيل RLS → الدوال (RPC).
-- كل الوصول من التطبيق بيتم عن طريق الدوال (RPC) بس، مفيش وصول مباشر للجداول.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1) الطلبة
-- ------------------------------------------------------------
create table if not exists public.students (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null,
  phone       text,
  grade       text not null default 'g2' check (grade in ('g1','g2')),
  school      text,
  note        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.students is 'طالب واحد لكل صف دراسي مسجل';

-- ------------------------------------------------------------
-- 2) أكواد الدخول (الكود نفسه مش بيتخزن، بنخزن الهاش بس)
-- ------------------------------------------------------------
create table if not exists public.access_codes (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students(id) on delete cascade,
  code_hash   text not null unique,           -- sha256(الكود + الملح)
  code_hint   text,                           -- آخر ٣ حروف للتذكير بس
  status      text not null default 'active' check (status in ('active','revoked','expired')),
  max_devices int  not null default 1,
  issued_at   timestamptz not null default now(),
  expires_at  timestamptz,
  revoked_at  timestamptz
);
comment on table public.access_codes is 'كود الطالب — الهاش فقط، الكود الخام مبيتخزنش';

-- ------------------------------------------------------------
-- 3) الجلسات (توكن الجهاز اللي بيدخل بيه الطالب)
-- ------------------------------------------------------------
create table if not exists public.sessions (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references public.students(id) on delete cascade,
  code_id      uuid references public.access_codes(id) on delete set null,
  token        text not null unique,
  device_label text,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz,
  revoked_at   timestamptz
);
comment on table public.sessions is 'توكن كل جهاز دخل بكود — أساس التحقق في كل طلب';

-- ------------------------------------------------------------
-- 4) المحاولات (كل مرة الطالب يمتحن)
-- ------------------------------------------------------------
create table if not exists public.attempts (
  id           bigserial primary key,
  student_id   uuid not null references public.students(id) on delete cascade,
  session_id   uuid references public.sessions(id) on delete set null,
  grade        text not null check (grade in ('g1','g2')),
  kind         text not null check (kind in ('lesson','exam')),
  lesson_idx   int,
  exam_idx     int,
  title        text,
  mcq_score    int    not null default 0,
  mcq_total    int    not null default 0,
  essay_score  numeric(6,2) not null default 0,
  essay_max    numeric(6,2) not null default 0,
  final_score  numeric(6,2) not null default 0,
  final_total  numeric(6,2) not null default 0,
  duration_sec int,
  answers      jsonb,        -- [{i:0, chosen:2}, ...] للمراجعة
  source       text not null default 'app',
  created_at   timestamptz not null default now()
);
comment on table public.attempts is 'محاولة امتحان واحدة لكل صف';
create index if not exists attempts_student_idx on public.attempts (student_id, created_at desc);
create index if not exists attempts_quiz_idx    on public.attempts (grade, kind, lesson_idx, exam_idx);

-- ------------------------------------------------------------
-- 5) إجابات المقالي (لكل سؤال على حدة)
-- ------------------------------------------------------------
create table if not exists public.essay_answers (
  id          bigserial primary key,
  attempt_id  bigint references public.attempts(id) on delete cascade,
  student_id  uuid not null references public.students(id) on delete cascade,
  grade       text not null,
  kind        text not null,
  lesson_idx  int,
  exam_idx    int,
  qi          int not null,
  question    text,
  answer      text,
  score       numeric(6,2) not null default 0,
  max_score   numeric(6,2) not null default 0,
  covered     jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists essay_student_idx on public.essay_answers (student_id, created_at desc);

-- ------------------------------------------------------------
-- 6) اللي مفتوح لكل طالب (وحدات/دروس/امتحانات)
-- ------------------------------------------------------------
create table if not exists public.unlocks (
  id         bigserial primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  scope      text not null check (scope in ('unit','lesson','exam','all')),
  grade      text not null default 'g2',
  unit_no    int,
  lesson_idx int,
  exam_idx   int,
  granted_at timestamptz not null default now(),
  expires_at timestamptz
);
create index if not exists unlocks_student_idx on public.unlocks (student_id);

-- ------------------------------------------------------------
-- 7) طلبات الأكواد الجاية من التطبيق
-- ------------------------------------------------------------
create table if not exists public.code_requests (
  id         bigserial primary key,
  full_name  text not null,
  phone      text not null,
  grade      text,
  note       text,
  status     text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  student_id uuid references public.students(id) on delete set null
);
create index if not exists code_requests_status_idx on public.code_requests (status, created_at desc);

-- ------------------------------------------------------------
-- 8) إعدادات (مفتاح الإدارة كـ hash، ملح الأكواد)
-- ------------------------------------------------------------
create table if not exists public.settings (
  key   text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 9) updated_at أوتوماتيك
-- ------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists students_touch on public.students;
create trigger students_touch before update on public.students
for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------
-- 10) تفعيل RLS: مفيش وصول مباشر لأي جدول من التطبيق
-- ------------------------------------------------------------
alter table public.students      enable row level security;
alter table public.access_codes  enable row level security;
alter table public.sessions      enable row level security;
alter table public.attempts      enable row level security;
alter table public.essay_answers enable row level security;
alter table public.unlocks       enable row level security;
alter table public.code_requests enable row level security;
alter table public.settings      enable row level security;
-- مفيش policies = مفيش وصول بـ anon key. الوصول كله من الدوال تحت.

-- ============================================================
-- الدوال (RPC) — كل اللي التطبيق بينده عليه
-- ============================================================

-- 11) التحقق من توكن الطالب ويرجّع بياناته
create or replace function public.app_verify(p_token text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  select st.id, st.full_name, st.grade, se.id as session_id
    into s
  from sessions se join students st on st.id = se.student_id
  where se.token = p_token and se.revoked_at is null;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;

  update sessions set last_seen_at = now() where id = s.session_id;

  return jsonb_build_object(
    'ok', true,
    'student_id', s.id,
    'name', s.full_name,
    'grade', s.grade,
    'unlocks', coalesce((
      select jsonb_agg(jsonb_build_object('scope', u.scope, 'grade', u.grade, 'unit', u.unit_no,
                                          'lesson', u.lesson_idx, 'exam', u.exam_idx))
      from unlocks u where u.student_id = s.id and (u.expires_at is null or u.expires_at > now())
    ), '[]'::jsonb)
  );
end $$;

-- 12) حفظ محاولة (اختيار + مقالي اختياري)
create or replace function public.app_save_attempt(p_token text, p jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare s record; aid bigint; e jsonb;
begin
  select st.id, se.id as session_id into s
  from sessions se join students st on st.id = se.student_id
  where se.token = p_token and se.revoked_at is null;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;

  insert into attempts (student_id, session_id, grade, kind, lesson_idx, exam_idx, title,
                        mcq_score, mcq_total, essay_score, essay_max, final_score, final_total,
                        duration_sec, answers, source)
  values (s.id, s.session_id,
          coalesce(p->>'grade','g2'),
          coalesce(p->>'kind','lesson'),
          nullif(p->>'lesson_idx','')::int,
          nullif(p->>'exam_idx','')::int,
          p->>'title',
          coalesce((p->>'mcq_score')::int,0),
          coalesce((p->>'mcq_total')::int,0),
          coalesce((p->>'essay_score')::numeric,0),
          coalesce((p->>'essay_max')::numeric,0),
          coalesce((p->>'final_score')::numeric,0),
          coalesce((p->>'final_total')::numeric,0),
          nullif(p->>'duration_sec','')::int,
          p->'answers',
          coalesce(p->>'source','app'))
  returning id into aid;

  for e in select * from jsonb_array_elements(coalesce(p->'essays','[]'::jsonb)) loop
    insert into essay_answers (attempt_id, student_id, grade, kind, lesson_idx, exam_idx, qi,
                               question, answer, score, max_score, covered)
    values (aid, s.id, coalesce(p->>'grade','g2'), coalesce(p->>'kind','lesson'),
            nullif(p->>'lesson_idx','')::int, nullif(p->>'exam_idx','')::int,
            coalesce((e->>'qi')::int,0), e->>'question', e->>'answer',
            coalesce((e->>'score')::numeric,0), coalesce((e->>'max')::numeric,0), e->'covered');
  end loop;

  return jsonb_build_object('ok', true, 'attempt_id', aid);
end $$;

-- 13) نتايج الطالب نفسه
create or replace function public.app_my_results(p_token text, p_limit int default 100)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare s record;
begin
  select st.id into s
  from sessions se join students st on st.id = se.student_id
  where se.token = p_token and se.revoked_at is null;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;

  return jsonb_build_object('ok', true, 'results', coalesce((
    select jsonb_agg(row_to_json(t) order by t.created_at desc)
    from (
      select a.id, a.title, a.grade, a.kind, a.lesson_idx, a.exam_idx,
             a.mcq_score, a.mcq_total, a.essay_score, a.essay_max,
             a.final_score, a.final_total, a.created_at
      from attempts a
      where a.student_id = s.id
      order by a.created_at desc
      limit greatest(1, least(p_limit, 500))
    ) t
  ), '[]'::jsonb));
end $$;

-- 14) طلب كود جديد من التطبيق
create or replace function public.app_request_code(p_name text, p_phone text, p_grade text default 'g2', p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare rid bigint;
begin
  if length(trim(coalesce(p_name,''))) < 3 then
    return jsonb_build_object('ok', false, 'error', 'bad_name');
  end if;
  if p_phone !~ '^[0-9+ ]{8,20}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_phone');
  end if;
  -- حد أقصى ٣ طلبات في اليوم من نفس الرقم
  if (select count(*) from code_requests
      where phone = p_phone and created_at > now() - interval '1 day') >= 3 then
    return jsonb_build_object('ok', false, 'error', 'too_many');
  end if;

  insert into code_requests (full_name, phone, grade, note)
  values (trim(p_name), trim(p_phone), coalesce(p_grade,'g2'), p_note)
  returning id into rid;

  return jsonb_build_object('ok', true, 'request_id', rid);
end $$;

-- 15) لوحة الإدارة: قايمة الطلبة ومحاولاتهم (بمفتاح الإدارة)
create or replace function public.app_admin_students(p_admin_key text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  select (value = encode(digest(p_admin_key,'sha256'),'hex')) into ok
  from settings where key = 'admin_key_hash';
  if not coalesce(ok,false) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  return jsonb_build_object('ok', true, 'students', coalesce((
    select jsonb_agg(row_to_json(t) order by t.last_at desc nulls last)
    from (
      select st.id, st.full_name, st.phone, st.grade, st.created_at,
             (select count(*) from attempts a where a.student_id = st.id) as attempts,
             (select max(a.created_at) from attempts a where a.student_id = st.id) as last_at,
             (select max(a.final_score) from attempts a where a.student_id = st.id) as best_score,
             (select count(*) from access_codes c where c.student_id = st.id and c.status='active') as active_codes
      from students st
    ) t
  ), '[]'::jsonb));
end $$;

-- 16) لوحة الإدارة: كل المحاولات (للتصدير والمراجعة)
create or replace function public.app_admin_attempts(p_admin_key text, p_limit int default 2000)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  select (value = encode(digest(p_admin_key,'sha256'),'hex')) into ok
  from settings where key = 'admin_key_hash';
  if not coalesce(ok,false) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  return jsonb_build_object('ok', true, 'attempts', coalesce((
    select jsonb_agg(row_to_json(t) order by t.created_at desc)
    from (
      select a.id, st.full_name, st.phone, a.grade, a.kind, a.lesson_idx, a.exam_idx, a.title,
             a.mcq_score, a.mcq_total, a.essay_score, a.essay_max, a.final_score, a.final_total,
             a.duration_sec, a.created_at
      from attempts a join students st on st.id = a.student_id
      order by a.created_at desc
      limit greatest(1, least(p_limit, 10000))
    ) t
  ), '[]'::jsonb));
end $$;

-- 17) لوحة الإدارة: إصدار كود لطالب (السيرفر هو اللي بيولّد الكود ويرجّعه مرة واحدة)
create or replace function public.app_admin_issue_code(p_admin_key text, p_student_name text,
                                                       p_phone text default null, p_grade text default 'g2',
                                                       p_days int default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare ok boolean; sid uuid; raw text; salt text;
begin
  select (value = encode(digest(p_admin_key,'sha256'),'hex')) into ok
  from settings where key = 'admin_key_hash';
  if not coalesce(ok,false) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  select value into salt from settings where key = 'code_salt';
  salt := coalesce(salt, 'tarikh-bbsata-2026');

  insert into students (full_name, phone, grade)
  values (trim(p_student_name), p_phone, coalesce(p_grade,'g2'))
  returning id into sid;

  raw := upper(substr(encode(gen_random_bytes(6),'hex'), 1, 8));

  insert into access_codes (student_id, code_hash, code_hint, max_devices, expires_at)
  values (sid, encode(digest(raw || salt, 'sha256'),'hex'), right(raw,3), 1,
          case when p_days is null then null else now() + (p_days || ' days')::interval end);

  return jsonb_build_object('ok', true, 'student_id', sid, 'code', raw);
end $$;

-- 18) الدخول بالكود: يتحقق ويرجّع توكن جديد
create or replace function public.app_login(p_code text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare c record; salt text; tok text;
begin
  select value into salt from settings where key = 'code_salt';
  salt := coalesce(salt, 'tarikh-bbsata-2026');

  select c2.id, c2.student_id, st.full_name, st.grade
    into c
  from access_codes c2 join students st on st.id = c2.student_id
  where c2.code_hash = encode(digest(upper(trim(p_code)) || salt, 'sha256'),'hex')
    and c2.status = 'active'
    and (c2.expires_at is null or c2.expires_at > now());

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_code');
  end if;

  tok := encode(gen_random_bytes(24),'hex');
  insert into sessions (student_id, code_id, token) values (c.student_id, c.id, tok);

  return jsonb_build_object('ok', true, 'token', tok, 'name', c.full_name, 'grade', c.grade);
end $$;

-- ------------------------------------------------------------
-- 19) صلاحيات: التطبيق بينده الدوال بس
-- ------------------------------------------------------------
revoke all on function public.app_verify(text) from public;
grant execute on function public.app_verify(text) to anon, authenticated;
grant execute on function public.app_save_attempt(text, jsonb) to anon, authenticated;
grant execute on function public.app_my_results(text, int) to anon, authenticated;
grant execute on function public.app_request_code(text, text, text, text) to anon, authenticated;
grant execute on function public.app_login(text) to anon, authenticated;
grant execute on function public.app_admin_students(text) to anon, authenticated;
grant execute on function public.app_admin_attempts(text, int) to anon, authenticated;
grant execute on function public.app_admin_issue_code(text, text, text, text, int) to anon, authenticated;

-- ------------------------------------------------------------
-- 20) قيم أولية (غيّرها بعد أول تشغيل)
-- ------------------------------------------------------------
insert into settings (key, value) values
  ('code_salt', 'tarikh-bbsata-2026')
on conflict (key) do nothing;

-- مفتاح الإدارة: بنحط الهاش بس. غيّره من SQL Editor:
--   insert into settings (key, value)
--   values ('admin_key_hash', encode(digest('المفتاح-الجديد','sha256'),'hex'))
--   on conflict (key) do update set value = excluded.value, updated_at = now();
