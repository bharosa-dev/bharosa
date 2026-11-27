-- Faster list + search (run in Supabase SQL Editor)

create index if not exists documents_owner_idx
  on public.documents (owner_user_id)
  where deleted_at is null;

create index if not exists documents_expiry_idx
  on public.documents (expiry_date)
  where deleted_at is null and expiry_date is not null;

create index if not exists documents_title_idx
  on public.documents using gin (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(doc_type,'') || ' ' || coalesce(issuer,'') || ' ' || coalesce(notes,'')));

-- Optional simple search RPC
create or replace function public.search_my_documents(p_query text)
returns setof public.documents
language sql
stable
security invoker
as $$
  select d.*
  from public.documents d
  where d.deleted_at is null
    and (
      p_query is null
      or length(trim(p_query)) = 0
      or to_tsvector('english', coalesce(d.title,'') || ' ' || coalesce(d.doc_type,'') || ' ' || coalesce(d.issuer,'') || ' ' || coalesce(d.notes,''))
         @@ plainto_tsquery('english', p_query)
      or d.title ilike '%' || p_query || '%'
      or d.doc_type ilike '%' || p_query || '%'
      or d.issuer ilike '%' || p_query || '%'
      or d.notes ilike '%' || p_query || '%'
    )
  order by d.created_at desc;
$$;

grant execute on function public.search_my_documents(text) to authenticated;
