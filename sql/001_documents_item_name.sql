alter table public.documents add column if not exists item_name text;
alter table public.documents add column if not exists category text;
alter table public.documents add column if not exists meta jsonb default '{}'::jsonb;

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
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  insert into public.documents (
    owner_user_id, title, doc_type, issuer, expiry_date, notes,
    item_name, category, meta
  ) values (
    auth.uid(),
    coalesce(nullif(trim(p_title), ''), coalesce(nullif(trim(p_item_name), ''), 'Untitled')),
    coalesce(nullif(trim(p_doc_type), ''), 'other'),
    p_issuer, p_expiry_date, p_notes,
    coalesce(nullif(trim(p_item_name), ''), nullif(trim(p_title), '')),
    p_category, coalesce(p_meta, '{}'::jsonb)
  ) returning id into new_id;
  return new_id;
end;
$$;

grant execute on function public.create_my_document(text, text, text, date, text, text, text, jsonb) to authenticated;
