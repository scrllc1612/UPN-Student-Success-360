-- UPN Student Success 360
-- Esquema SQL para Supabase.
-- Reemplaza el almacenamiento actual en localStorage:
-- - students[]
-- - students[].journey[]
-- - alertStatus {}
-- - scenarios[]
-- - selectedStudentId y theme

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------

create or replace function public.normalize_student_code(value text)
returns text
language sql
immutable
as $$
  select upper(regexp_replace(split_part(trim(coalesce(value, '')), '@', 1), '[[:space:]]+', '', 'g'));
$$;

create or replace function public.has_negative_comments(value text)
returns boolean
language sql
immutable
as $$
  select lower(coalesce(value, '')) like any (array[
    '%malo%', '%mala%', '%difícil%', '%dificil%', '%problema%',
    '%caro%', '%cara%', '%insatisfecho%', '%insatisfecha%',
    '%abandonar%', '%retirar%', '%pésimo%', '%pesimo%',
    '%estrés%', '%estres%', '%ansiedad%', '%cansado%', '%cansada%',
    '%deuda%', '%desmotivado%', '%desmotivada%', '%queja%'
  ]);
$$;

create or replace function public.calculate_student_health_score(
  p_satisfaction integer,
  p_participation text,
  p_work_status text,
  p_comments text
)
returns integer
language plpgsql
immutable
as $$
declare
  safe_satisfaction integer := greatest(1, least(10, coalesce(p_satisfaction, 1)));
  satisfaction_score numeric;
  participation_score numeric;
  work_score numeric;
  indicator_count integer := 0;
  alert_score numeric;
  comment_score numeric;
begin
  satisfaction_score := safe_satisfaction * 10;

  participation_score := case p_participation
    when 'Alta' then 100
    when 'Media' then 65
    when 'Baja' then 25
    else 65
  end;

  work_score := case p_work_status
    when 'No trabaja' then 100
    when 'Tiempo parcial' then 75
    when 'Emprendimiento propio' then 70
    when 'Tiempo completo' then 40
    else 70
  end;

  if safe_satisfaction < 5 then indicator_count := indicator_count + 1; end if;
  if p_participation = 'Baja' then indicator_count := indicator_count + 1; end if;
  if p_work_status = 'Tiempo completo' then indicator_count := indicator_count + 1; end if;
  if public.has_negative_comments(p_comments) then indicator_count := indicator_count + 1; end if;

  alert_score := greatest(15, 100 - indicator_count * 24);
  comment_score := case when public.has_negative_comments(p_comments) then 25 else 100 end;

  return round(
    satisfaction_score * 0.35 +
    participation_score * 0.25 +
    work_score * 0.20 +
    alert_score * 0.10 +
    comment_score * 0.10
  )::integer;
end;
$$;

create or replace function public.calculate_student_risk(
  p_satisfaction integer,
  p_participation text,
  p_work_status text,
  p_comments text,
  p_health_score integer
)
returns text
language plpgsql
immutable
as $$
declare
  points integer := 0;
  safe_satisfaction integer := greatest(1, least(10, coalesce(p_satisfaction, 1)));
  safe_health_score integer := coalesce(
    p_health_score,
    public.calculate_student_health_score(p_satisfaction, p_participation, p_work_status, p_comments)
  );
begin
  if safe_satisfaction < 5 then
    points := points + 4;
  elsif safe_satisfaction < 7 then
    points := points + 1;
  end if;

  if p_participation = 'Baja' then points := points + 2; end if;
  if p_work_status = 'Tiempo completo' then points := points + 2; end if;
  if public.has_negative_comments(p_comments) then points := points + 2; end if;

  if safe_health_score < 50 then
    points := points + 3;
  elsif safe_health_score < 65 then
    points := points + 1;
  end if;

  if points >= 6 or safe_satisfaction < 4 then return 'Alto'; end if;
  if points >= 3 then return 'Medio'; end if;
  return 'Bajo';
end;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Tabla principal: reemplaza state.students[]
-- ---------------------------------------------------------------------

create table if not exists public.students (
  id text primary key default gen_random_uuid()::text,
  code text not null,
  name text not null,
  last_name text not null,
  career text not null default 'Sin carrera',
  cycle text not null default 'I',
  modality text not null default 'Presencial',
  work_status text not null default 'No trabaja',
  satisfaction integer not null default 1,
  participation text not null default 'Media',
  need text not null default 'Orientación académica',
  pain text not null default 'No especificado',
  channel text not null default 'WhatsApp',
  email text not null default '',
  phone text not null default '',
  comments text not null default '',
  health_score integer not null default 0,
  risk text not null default 'Bajo',
  source text not null default 'manual',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint students_code_required check (length(trim(code)) > 0),
  constraint students_name_required check (length(trim(name)) > 0),
  constraint students_last_name_required check (length(trim(last_name)) > 0),
  constraint students_cycle_check check (cycle in ('I','II','III','IV','V','VI','VII','VIII','IX','X')),
  constraint students_satisfaction_check check (satisfaction between 1 and 10),
  constraint students_participation_check check (participation in ('Alta','Media','Baja')),
  constraint students_health_score_check check (health_score between 0 and 100),
  constraint students_risk_check check (risk in ('Bajo','Medio','Alto')),
  constraint students_source_check check (source in ('manual','public_form','import','migration'))
);

create unique index if not exists students_code_unique_idx on public.students (upper(code));
create index if not exists students_career_idx on public.students (career);
create index if not exists students_cycle_idx on public.students (cycle);
create index if not exists students_risk_idx on public.students (risk);
create index if not exists students_created_at_idx on public.students (created_at desc);

create or replace function public.prepare_student_record()
returns trigger
language plpgsql
as $$
begin
  if new.id is null or length(trim(new.id)) = 0 then
    new.id := gen_random_uuid()::text;
  end if;

  new.code := public.normalize_student_code(new.code);
  new.name := trim(coalesce(new.name, ''));
  new.last_name := trim(coalesce(new.last_name, ''));
  new.career := trim(coalesce(nullif(new.career, ''), 'Sin carrera'));
  new.modality := trim(coalesce(nullif(new.modality, ''), 'Presencial'));
  new.work_status := trim(coalesce(nullif(new.work_status, ''), 'No trabaja'));
  new.need := trim(coalesce(nullif(new.need, ''), 'Orientación académica'));
  new.pain := trim(coalesce(nullif(new.pain, ''), 'No especificado'));
  new.channel := trim(coalesce(nullif(new.channel, ''), 'WhatsApp'));
  new.email := trim(coalesce(new.email, ''));
  new.phone := trim(coalesce(new.phone, ''));
  new.comments := trim(coalesce(new.comments, ''));
  new.satisfaction := greatest(1, least(10, coalesce(new.satisfaction, 1)));

  new.health_score := public.calculate_student_health_score(
    new.satisfaction,
    new.participation,
    new.work_status,
    new.comments
  );
  new.risk := public.calculate_student_risk(
    new.satisfaction,
    new.participation,
    new.work_status,
    new.comments,
    new.health_score
  );

  if tg_op = 'INSERT' then
    new.created_at := coalesce(new.created_at, now());
    new.updated_at := coalesce(new.updated_at, new.created_at, now());
  else
    new.updated_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists students_prepare_record on public.students;
create trigger students_prepare_record
before insert or update on public.students
for each row execute function public.prepare_student_record();

-- ---------------------------------------------------------------------
-- Journey: reemplaza students[].journey[]
-- ---------------------------------------------------------------------

create table if not exists public.student_journey_events (
  id text primary key default gen_random_uuid()::text,
  student_id text not null references public.students(id) on delete cascade,
  event_date timestamptz not null default now(),
  event_type text not null default 'registro',
  title text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint student_journey_events_title_required check (length(trim(title)) > 0)
);

create index if not exists student_journey_events_student_date_idx
on public.student_journey_events (student_id, event_date desc);

drop trigger if exists student_journey_events_updated_at on public.student_journey_events;
create trigger student_journey_events_updated_at
before update on public.student_journey_events
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Alertas: reemplaza state.alertStatus {}
-- Las alertas se calculan desde students; aqui solo se guarda su estado.
-- alert_key equivale al id usado hoy: `${student.id}-${type}`.
-- ---------------------------------------------------------------------

create table if not exists public.student_alert_statuses (
  id text primary key default gen_random_uuid()::text,
  student_id text not null references public.students(id) on delete cascade,
  alert_type text not null,
  alert_key text generated always as (student_id || '-' || alert_type) stored,
  status text not null default 'Pendiente',
  attended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint student_alert_statuses_type_check check (
    alert_type in ('satisfaction','participation','health','risk','comments')
  ),
  constraint student_alert_statuses_status_check check (status in ('Pendiente','Atendida')),
  constraint student_alert_statuses_unique_alert unique (student_id, alert_type),
  constraint student_alert_statuses_unique_key unique (alert_key)
);

create index if not exists student_alert_statuses_student_idx
on public.student_alert_statuses (student_id);

drop trigger if exists student_alert_statuses_updated_at on public.student_alert_statuses;

create or replace function public.prepare_alert_status_record()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'Atendida' and old.status is distinct from 'Atendida' then
    new.attended_at := now();
  elsif new.status = 'Pendiente' then
    new.attended_at := null;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger student_alert_statuses_updated_at
before update on public.student_alert_statuses
for each row execute function public.prepare_alert_status_record();

-- ---------------------------------------------------------------------
-- Simulador: reemplaza state.scenarios[]
-- ---------------------------------------------------------------------

create table if not exists public.simulation_scenarios (
  id text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  pension numeric(5,2) not null default 0,
  tutoring integer not null default 0,
  scholarships integer not null default 0,
  campaign text not null default 'Ninguna',
  psychological text not null default 'No',

  base_rate numeric(7,2) not null default 0,
  dropout_rate numeric(7,2) not null default 0,
  recovered integer not null default 0,
  cost numeric(12,2) not null default 0,
  roi numeric(9,2) not null default 0,

  constraint simulation_scenarios_pension_check check (pension between 0 and 30),
  constraint simulation_scenarios_tutoring_check check (tutoring between 0 and 10),
  constraint simulation_scenarios_scholarships_check check (scholarships between 0 and 50),
  constraint simulation_scenarios_campaign_check check (campaign in ('Ninguna','Email','WhatsApp','Ambas')),
  constraint simulation_scenarios_psychological_check check (psychological in ('Sí','Si','No')),
  constraint simulation_scenarios_rates_check check (base_rate >= 0 and dropout_rate >= 0),
  constraint simulation_scenarios_projection_check check (recovered >= 0 and cost >= 0)
);

create index if not exists simulation_scenarios_created_at_idx
on public.simulation_scenarios (created_at desc);

drop trigger if exists simulation_scenarios_updated_at on public.simulation_scenarios;
create trigger simulation_scenarios_updated_at
before update on public.simulation_scenarios
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Preferencias de la app: reemplaza selectedStudentId y THEME_KEY.
-- Para una sola instancia usa id = 'default'.
-- Si luego usas Supabase Auth, puedes crear una fila por usuario.
-- ---------------------------------------------------------------------

create table if not exists public.app_preferences (
  id text primary key default 'default',
  selected_student_id text references public.students(id) on delete set null,
  theme text not null default 'dark',
  current_module text not null default 'dashboard',
  simulator_defaults jsonb not null default '{"pension":0,"tutoring":0,"scholarships":0,"campaign":"Ninguna","psychological":"No"}'::jsonb,
  saved_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint app_preferences_theme_check check (theme in ('dark','light'))
);

insert into public.app_preferences (id)
values ('default')
on conflict (id) do nothing;

drop trigger if exists app_preferences_updated_at on public.app_preferences;
create trigger app_preferences_updated_at
before update on public.app_preferences
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Vistas de compatibilidad para reconstruir el estado actual de app.js
-- ---------------------------------------------------------------------

create or replace view public.app_students as
select
  s.id,
  s.code,
  s.name,
  s.last_name as "lastName",
  s.career,
  s.cycle,
  s.modality,
  s.work_status as work,
  s.satisfaction,
  s.participation,
  s.need,
  s.pain,
  s.channel,
  s.email,
  s.phone,
  s.comments,
  s.created_at as "createdAt",
  s.updated_at as "updatedAt",
  s.health_score as "healthScore",
  s.risk,
  coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', j.id,
        'date', j.event_date,
        'type', j.event_type,
        'title', j.title,
        'description', j.description
      )
      order by j.event_date desc
    ) filter (where j.id is not null),
    '[]'::jsonb
  ) as journey
from public.students s
left join public.student_journey_events j on j.student_id = s.id
group by s.id
order by s.created_at desc;

create or replace view public.app_alert_status as
select coalesce(jsonb_object_agg(alert_key, status), '{}'::jsonb) as "alertStatus"
from public.student_alert_statuses;

create or replace view public.app_scenarios as
select
  id,
  created_at as "createdAt",
  jsonb_build_object(
    'pension', pension,
    'tutoring', tutoring,
    'scholarships', scholarships,
    'campaign', campaign,
    'psychological', psychological
  ) as controls,
  jsonb_build_object(
    'baseRate', base_rate,
    'dropoutRate', dropout_rate,
    'recovered', recovered,
    'cost', cost,
    'roi', roi
  ) as projection
from public.simulation_scenarios
order by created_at desc;

create or replace view public.v_student_alerts as
select
  s.id || '-' || alert.alert_type as id,
  s.id as student_id,
  alert.alert_type,
  coalesce(s.updated_at, s.created_at) as alert_date,
  alert.priority,
  alert.reason,
  alert.action,
  coalesce(status.status, 'Pendiente') as status
from public.students s
cross join lateral (
  values
    (
      'satisfaction',
      s.satisfaction < 5,
      format('Satisfacción crítica (%s/10)', s.satisfaction),
      'Alta',
      'Reunión con coordinación académica'
    ),
    (
      'participation',
      s.participation = 'Baja',
      'Participación académica baja',
      'Media',
      'Seguimiento en plataforma virtual'
    ),
    (
      'health',
      s.health_score < 50,
      format('Health Score en zona de riesgo (%s)', s.health_score),
      'Alta',
      'Activar intervención integral'
    ),
    (
      'risk',
      s.risk = 'Alto',
      'Riesgo alto de deserción detectado',
      'Alta',
      'Contacto directo esta semana'
    ),
    (
      'comments',
      public.has_negative_comments(s.comments),
      'Se detectaron comentarios negativos',
      'Media',
      'Seguimiento psicológico preventivo'
    )
) as alert(alert_type, is_active, reason, priority, action)
left join public.student_alert_statuses status
  on status.student_id = s.id
 and status.alert_type = alert.alert_type
where alert.is_active;

-- ---------------------------------------------------------------------
-- Row Level Security recomendado para Supabase
-- ---------------------------------------------------------------------

alter table public.students enable row level security;
alter table public.student_journey_events enable row level security;
alter table public.student_alert_statuses enable row level security;
alter table public.simulation_scenarios enable row level security;
alter table public.app_preferences enable row level security;

drop policy if exists "anon can register students" on public.students;
create policy "anon can register students"
on public.students
for insert
to anon
with check (true);

drop policy if exists "anon can create initial journey events" on public.student_journey_events;
create policy "anon can create initial journey events"
on public.student_journey_events
for insert
to anon
with check (true);

drop policy if exists "authenticated can manage students" on public.students;
create policy "authenticated can manage students"
on public.students
for all
to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can manage journey" on public.student_journey_events;
create policy "authenticated can manage journey"
on public.student_journey_events
for all
to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can manage alert statuses" on public.student_alert_statuses;
create policy "authenticated can manage alert statuses"
on public.student_alert_statuses
for all
to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can manage scenarios" on public.simulation_scenarios;
create policy "authenticated can manage scenarios"
on public.simulation_scenarios
for all
to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can manage app preferences" on public.app_preferences;
create policy "authenticated can manage app preferences"
on public.app_preferences
for all
to authenticated
using (true)
with check (true);

grant usage on schema public to anon, authenticated;

grant insert on public.students to anon;
grant insert on public.student_journey_events to anon;

grant select, insert, update, delete on public.students to authenticated;
grant select, insert, update, delete on public.student_journey_events to authenticated;
grant select, insert, update, delete on public.student_alert_statuses to authenticated;
grant select, insert, update, delete on public.simulation_scenarios to authenticated;
grant select, insert, update, delete on public.app_preferences to authenticated;

grant select on public.app_students to authenticated;
grant select on public.app_alert_status to authenticated;
grant select on public.app_scenarios to authenticated;
grant select on public.v_student_alerts to authenticated;
