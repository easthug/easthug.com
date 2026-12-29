-- 이스트허그 홈페이지 관리용 저장 공간. Supabase > SQL Editor에 전체를 붙여 넣고 한 번 실행한다. (여러 번 실행해도 안전)
create table if not exists public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text,
  role text not null default 'editor' check (role in ('owner','editor'))
);
create table if not exists public.site_docs (
  col text not null check (col in ('slots','texts','works','extras','layout','releases')),
  id text not null,
  data jsonb not null,
  primary key (col, id)
);
alter table public.members enable row level security;
alter table public.site_docs enable row level security;

create or replace function public.is_member() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = (select auth.uid())) $$;
revoke all on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

revoke all on public.members, public.site_docs from anon, authenticated;
grant select on public.members to authenticated;
grant select, insert, update on public.site_docs to authenticated;
grant all on public.members, public.site_docs to service_role;

drop policy if exists "members read" on public.members;
create policy "members read" on public.members for select to authenticated using (public.is_member());
drop policy if exists "docs read" on public.site_docs;
create policy "docs read" on public.site_docs for select to authenticated using (public.is_member());
-- 공개 기록(releases)은 서버 함수만 쓴다
drop policy if exists "docs add" on public.site_docs;
create policy "docs add" on public.site_docs for insert to authenticated with check (public.is_member() and col <> 'releases');
drop policy if exists "docs edit" on public.site_docs;
create policy "docs edit" on public.site_docs for update to authenticated using (public.is_member() and col <> 'releases') with check (public.is_member() and col <> 'releases');

-- 올린 사진
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 5242880, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];
drop policy if exists "site images add" on storage.objects;
create policy "site images add" on storage.objects for insert to authenticated with check (bucket_id = 'site-images' and public.is_member());
