-- Bharosa v1 vault-only schema (owner documents, no family, no medicine)
-- Apply on a FRESH or cleaned project. Review every policy before pilot.

-- Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

-- Auto profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', null)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Documents (owner-only in v1)
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  item_name text,
  doc_type text not null default 'other'
    check (doc_type in ('appliance','vehicle','insurance','id','education','other')),
  issuer text,
  expiry_date date,
  notes text,
  file_path text,
  file_mime text,
  file_size_bytes bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint documents_owner_required check (owner_user_id is not null)
);

create index if not exists documents_owner_active_idx
  on public.documents (owner_user_id)
  where deleted_at is null;

create index if not exists documents_expiry_idx
  on public.documents (expiry_date)
  where deleted_at is null and expiry_date is not null;

alter table public.documents enable row level security;
alter table public.documents force row level security;

-- Owner-only policies (v1: no sharing)
drop policy if exists documents_select on public.documents;
create policy documents_select on public.documents
  for select to authenticated
  using (owner_user_id = auth.uid() and deleted_at is null);

drop policy if exists documents_insert on public.documents;
create policy documents_insert on public.documents
  for insert to authenticated
  with check (owner_user_id = auth.uid());

drop policy if exists documents_update on public.documents;
create policy documents_update on public.documents
  for update to authenticated
  using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());

drop policy if exists documents_delete on public.documents;
create policy documents_delete on public.documents
  for delete to authenticated
  using (owner_user_id = auth.uid());

-- Secure create: owner always auth.uid(), no client-supplied owner
create or replace function public.create_my_document(
  p_title text,
  p_doc_type text default 'other',
  p_issuer text default null,
  p_expiry_date date default null,
  p_notes text default null,
  p_item_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  new_id uuid;
  v_type text;
  v_title text;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  v_title := nullif(trim(coalesce(p_item_name, p_title, '')), '');
  if v_title is null then
    raise exception 'Title required';
  end if;

  v_type := coalesce(nullif(trim(p_doc_type), ''), 'other');
  if v_type not in ('appliance','vehicle','insurance','id','education','other') then
    v_type := 'other';
  end if;

  insert into public.documents (
    owner_user_id, title, item_name, doc_type, issuer, expiry_date, notes
  ) values (
    auth.uid(),
    v_title,
    coalesce(nullif(trim(p_item_name), ''), v_title),
    v_type,
    nullif(trim(p_issuer), ''),
    p_expiry_date,
    nullif(trim(p_notes), '')
  )
  returning id into new_id;

  return new_id;
end;
$$;

revoke all on function public.create_my_document(text, text, text, date, text, text) from public;
revoke all on function public.create_my_document(text, text, text, date, text, text) from anon;
grant execute on function public.create_my_document(text, text, text, date, text, text) to authenticated;

-- Hard delete document row + clear path (storage object deleted from client/RPC separately)
create or replace function public.delete_my_document(p_id uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_path text;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select file_path into v_path
  from public.documents
  where id = p_id and owner_user_id = auth.uid();

  if not found then
    raise exception 'Not found';
  end if;

  delete from public.documents
  where id = p_id and owner_user_id = auth.uid();

  return v_path; -- client removes storage object if not null
end;
$$;

revoke all on function public.delete_my_document(uuid) from public;
revoke all on function public.delete_my_document(uuid) from anon;
grant execute on function public.delete_my_document(uuid) to authenticated;
