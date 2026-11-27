-- Bharosa v3 schema additions (run in Supabase SQL Editor)

-- Flexible metadata on documents
alter table public.documents
  add column if not exists item_name text,
  add column if not exists category text,
  add column if not exists meta jsonb default '{}'::jsonb;

create index if not exists documents_item_name_idx on public.documents (item_name);
create index if not exists documents_category_idx on public.documents (category);

-- Family people (may or may not have Bharosa account)
create table if not exists public.family_people (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  full_name text not null,
  phone text,
  email text,
  age int,
  dob date,
  gender text check (gender in ('male','female','other','unspecified') or gender is null),
  relation text,
  user_id uuid references auth.users(id) on delete set null,
  added_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists family_people_family_idx on public.family_people (family_id);
create index if not exists family_people_email_idx on public.family_people (lower(email));

alter table public.family_people enable row level security;

drop policy if exists family_people_member_all on public.family_people;
create policy family_people_member_all on public.family_people
  for all to authenticated
  using (
    exists (
      select 1 from public.family_members fm
      where fm.family_id = family_people.family_id and fm.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.family_members fm
      where fm.family_id = family_people.family_id and fm.user_id = auth.uid()
    )
  );

-- Share to contact without account
create table if not exists public.document_contact_shares (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  family_person_id uuid not null references public.family_people(id) on delete cascade,
  can_view boolean default true,
  can_download boolean default false,
  share_token text unique default encode(gen_random_bytes(16), 'hex'),
  revoked_at timestamptz,
  granted_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.document_contact_shares enable row level security;

drop policy if exists dcs_owner on public.document_contact_shares;
create policy dcs_owner on public.document_contact_shares
  for all to authenticated
  using (
    exists (
      select 1 from public.documents d
      where d.id = document_id and d.owner_user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.documents d
      where d.id = document_id and d.owner_user_id = auth.uid()
    )
  );

-- Medicines (if not already)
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
  time_of_day time not null,
  label text,
  created_at timestamptz not null default now()
);

create table if not exists public.medicine_dose_logs (
  id uuid primary key default gen_random_uuid(),
  medicine_id uuid not null references public.medicines(id) on delete cascade,
  schedule_id uuid references public.medicine_schedules(id) on delete set null,
  dose_date date not null default (timezone('utc', now())::date),
  status text not null check (status in ('pending','taken','skipped')),
  taken_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists dose_logs_created_idx on public.medicine_dose_logs (created_at desc);

alter table public.medicines enable row level security;
alter table public.medicine_schedules enable row level security;
alter table public.medicine_dose_logs enable row level security;

drop policy if exists medicines_all on public.medicines;
create policy medicines_all on public.medicines for all to authenticated
  using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());

drop policy if exists medicine_schedules_all on public.medicine_schedules;
create policy medicine_schedules_all on public.medicine_schedules for all to authenticated
  using (exists (select 1 from public.medicines m where m.id = medicine_id and m.owner_user_id = auth.uid()))
  with check (exists (select 1 from public.medicines m where m.id = medicine_id and m.owner_user_id = auth.uid()));

drop policy if exists medicine_dose_logs_all on public.medicine_dose_logs;
create policy medicine_dose_logs_all on public.medicine_dose_logs for all to authenticated
  using (exists (select 1 from public.medicines m where m.id = medicine_id and m.owner_user_id = auth.uid()))
  with check (exists (select 1 from public.medicines m where m.id = medicine_id and m.owner_user_id = auth.uid()));

-- Update create_my_document to accept item_name, category, meta (recreate if needed)
create or replace function public.create_my_document(
  p_title text,
  p_doc_type text default 'other',
  p_issuer text default null,
  p_expiry_date date default null,
  p_notes text default null,
  p_item_name text default null,
  p_category text default null,
  p_meta jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  insert into public.documents (
    owner_user_id, title, doc_type, issuer, expiry_date, notes,
    item_name, category, meta, confirmation_status
  ) values (
    auth.uid(),
    coalesce(nullif(trim(p_title), ''), coalesce(nullif(trim(p_item_name), ''), 'Untitled')),
    coalesce(nullif(trim(p_doc_type), ''), 'other'),
    p_issuer,
    p_expiry_date,
    p_notes,
    p_item_name,
    p_category,
    coalesce(p_meta, '{}'::jsonb),
    'not_confirmed'
  )
  returning id into new_id;
  return new_id;
end;
$$;

grant execute on function public.create_my_document(text, text, text, date, text, text, text, jsonb) to authenticated;
