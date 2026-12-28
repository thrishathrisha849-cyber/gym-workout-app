-- IronLog Cloud Sync Schema for Supabase Postgres
-- Follows Supabase RLS & Postgres Best Practices:
--   • RLS enabled on every table in public schema
--   • Uses TO authenticated + (select auth.uid()) = user_id (never deprecated auth.role() or user_metadata)
--   • UPDATE policies include both USING and WITH CHECK
--   • Storage bucket 'progress-photos' is private with INSERT/SELECT/UPDATE/DELETE policies scoped to auth.uid() folder
--   • Explicit indexes on (user_id, updated_at) for fast delta sync queries

-- 1. Helper trigger to keep updated_at fresh on server writes
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.updated_at is null or new.updated_at <= old.updated_at then
    new.updated_at = timezone('utc', now());
  end if;
  return new;
end;
$$;

-- 2. Custom & Modified Exercises
create table if not exists public.exercises (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  primary_muscle text not null,
  secondary_muscles jsonb not null default '[]'::jsonb,
  equipment text not null,
  category text not null,
  default_rest_sec integer not null default 90,
  instructions text not null default '',
  notes text,
  is_custom boolean not null default true,
  is_default boolean not null default false,
  version integer not null default 1,
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create index if not exists idx_exercises_user_updated on public.exercises (user_id, updated_at desc);

alter table public.exercises enable row level security;

create policy "Users can view own exercises"
  on public.exercises for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own exercises"
  on public.exercises for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own exercises"
  on public.exercises for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own exercises"
  on public.exercises for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Workouts (stores nested exercises/sets payload cleanly as JSONB for atomic sync)
create table if not exists public.workouts (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  started_at timestamptz not null,
  completed_at timestamptz,
  duration_sec integer not null default 0,
  notes text,
  template_id text,
  bodyweight_kg numeric(6,2),
  exercises jsonb not null default '[]'::jsonb,
  total_volume_kg numeric(12,2) not null default 0,
  total_sets integer not null default 0,
  pr_count integer not null default 0,
  version integer not null default 1,
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create index if not exists idx_workouts_user_updated on public.workouts (user_id, updated_at desc);
create index if not exists idx_workouts_user_started on public.workouts (user_id, started_at desc);

alter table public.workouts enable row level security;

create policy "Users can view own workouts"
  on public.workouts for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own workouts"
  on public.workouts for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own workouts"
  on public.workouts for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own workouts"
  on public.workouts for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Workout Templates / Routines
create table if not exists public.workout_templates (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  description text,
  color text not null default '#a3e635',
  exercises jsonb not null default '[]'::jsonb,
  last_used_at timestamptz,
  version integer not null default 1,
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create index if not exists idx_templates_user_updated on public.workout_templates (user_id, updated_at desc);

alter table public.workout_templates enable row level security;

create policy "Users can view own templates"
  on public.workout_templates for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own templates"
  on public.workout_templates for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own templates"
  on public.workout_templates for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own templates"
  on public.workout_templates for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 5. Body Measurements
create table if not exists public.body_measurements (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  bodyweight_kg numeric(6,2),
  body_fat_pct numeric(5,2),
  chest_cm numeric(6,2),
  waist_cm numeric(6,2),
  hips_cm numeric(6,2),
  arms_cm numeric(6,2),
  thighs_cm numeric(6,2),
  shoulders_cm numeric(6,2),
  neck_cm numeric(6,2),
  calves_cm numeric(6,2),
  notes text,
  version integer not null default 1,
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create index if not exists idx_measurements_user_updated on public.body_measurements (user_id, updated_at desc);
create index if not exists idx_measurements_user_date on public.body_measurements (user_id, date desc);

alter table public.body_measurements enable row level security;

create policy "Users can view own measurements"
  on public.body_measurements for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own measurements"
  on public.body_measurements for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own measurements"
  on public.body_measurements for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own measurements"
  on public.body_measurements for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 6. Progress Photo Metadata (actual image stored in private Storage bucket 'progress-photos')
create table if not exists public.progress_photos (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  pose text not null default 'front',
  bodyweight_kg numeric(6,2),
  notes text,
  mime_type text not null,
  width integer not null,
  height integer not null,
  size_bytes integer not null,
  storage_path text not null,
  version integer not null default 1,
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create index if not exists idx_photos_user_updated on public.progress_photos (user_id, updated_at desc);
create index if not exists idx_photos_user_date on public.progress_photos (user_id, date desc);

alter table public.progress_photos enable row level security;

create policy "Users can view own progress photos"
  on public.progress_photos for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own progress photos"
  on public.progress_photos for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own progress photos"
  on public.progress_photos for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own progress photos"
  on public.progress_photos for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 7. Explicit Data API grants (scoped by RLS above)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.exercises to authenticated;
grant select, insert, update, delete on public.workouts to authenticated;
grant select, insert, update, delete on public.workout_templates to authenticated;
grant select, insert, update, delete on public.body_measurements to authenticated;
grant select, insert, update, delete on public.progress_photos to authenticated;

-- 8. Private Storage Bucket for Progress Photos (upsert requires SELECT + INSERT + UPDATE)
insert into storage.buckets (id, name, public)
values ('progress-photos', 'progress-photos', false)
on conflict (id) do nothing;

create policy "Users can read own progress photo files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can upload own progress photo files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can update own progress photo files"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete own progress photo files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
