-- Medicine tracking (run in Supabase SQL Editor)

create table if not exists public.medicines (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  dosage text,
  notes text,
  is_paused boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.medicine_schedules (
  id uuid primary key default gen_random_uuid(),
  medicine_id uuid not null references public.medicines(id) on delete cascade,
  time_of_day time not null, -- e.g. 08:00
  label text, -- Morning / Night
  created_at timestamptz not null default now()
);

create table if not exists public.medicine_dose_logs (
  id uuid primary key default gen_random_uuid(),
  medicine_id uuid not null references public.medicines(id) on delete cascade,
  schedule_id uuid references public.medicine_schedules(id) on delete set null,
  dose_date date not null default (timezone('utc', now())::date),
  status text not null check (status in ('pending', 'taken', 'skipped')),
  taken_at timestamptz,
  created_at timestamptz not null default now(),
  unique (medicine_id, schedule_id, dose_date)
);

create index if not exists medicines_owner_idx on public.medicines (owner_user_id) where deleted_at is null;
create index if not exists dose_logs_date_idx on public.medicine_dose_logs (dose_date);

alter table public.medicines enable row level security;
alter table public.medicine_schedules enable row level security;
alter table public.medicine_dose_logs enable row level security;

drop policy if exists medicines_all on public.medicines;
create policy medicines_all on public.medicines
  for all to authenticated
  using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());

drop policy if exists medicine_schedules_all on public.medicine_schedules;
create policy medicine_schedules_all on public.medicine_schedules
  for all to authenticated
  using (
    exists (
      select 1 from public.medicines m
      where m.id = medicine_id and m.owner_user_id = auth.uid() and m.deleted_at is null
    )
  )
  with check (
    exists (
      select 1 from public.medicines m
      where m.id = medicine_id and m.owner_user_id = auth.uid() and m.deleted_at is null
    )
  );

drop policy if exists medicine_dose_logs_all on public.medicine_dose_logs;
create policy medicine_dose_logs_all on public.medicine_dose_logs
  for all to authenticated
  using (
    exists (
      select 1 from public.medicines m
      where m.id = medicine_id and m.owner_user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.medicines m
      where m.id = medicine_id and m.owner_user_id = auth.uid()
    )
  );
