-- 대표 계정 등록. Authentication > Users에서 east@easthug.com 계정을 먼저 만든 다음 실행한다.
insert into public.members (user_id, name, email, role)
select id, '고동욱', email, 'owner' from auth.users where email = 'east@easthug.com'
on conflict (user_id) do update set role = 'owner', name = excluded.name;
select name, email, role from public.members;
