create table if not exists public.records (
 id uuid primary key,
 owner uuid not null default auth.uid() references auth.users on delete cascade,
 payload jsonb not null
);
alter table public.records enable row level security;
revoke all on public.records from anon;
grant select,insert,update,delete on public.records to authenticated;
drop policy if exists own_records on public.records;
create policy own_records on public.records for all to authenticated using (owner=auth.uid()) with check (owner=auth.uid());
insert into storage.buckets(id,name,public) values ('directorcrix','directorcrix',false) on conflict do nothing;
drop policy if exists own_directorcrix_files on storage.objects;
create policy own_directorcrix_files on storage.objects for all to authenticated
using (bucket_id='directorcrix' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='directorcrix' and (storage.foldername(name))[1]=auth.uid()::text);