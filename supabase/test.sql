-- Checks 001_sync.sql on an empty database (npm run test:db). Stops at the first failure.
\set ON_ERROR_STOP on
\set QUIET on
-- What Supabase provides, including its generous default rights.
create role anon; create role authenticated;
create schema auth; grant usage on schema auth, public to anon, authenticated;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable
  as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
\i supabase/migrations/001_sync.sql

create function public.check_that(what text, ok boolean) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FAILED: %', what; end if;
  raise notice 'ok: %', what;
end $$;
create function public.must_fail(what text, command text) returns void language plpgsql as $$
begin
  begin execute command;
  exception when others then raise notice 'ok: % (%)', what, sqlerrm; return;
  end;
  raise exception 'FAILED: %', what;
end $$;
\o /dev/null
create function public.person(id text, name text, at bigint, deleted boolean = false) returns jsonb
  language sql as $$ select jsonb_build_array(jsonb_build_object(
    'id', id, 'name', name, 'color', 1, 'deleted', deleted, 'updated_at', at)) $$;
create function public.rec(person text, ayah int, memorized boolean, at bigint) returns jsonb
  language sql as $$ select jsonb_build_array(jsonb_build_object('person', person, 'surah', 112,
    'ayah', ayah, 'memorized', memorized, 'reviewed_at', at, 'days', 7, 'updated_at', at)) $$;

insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
set role authenticated;
set test.uid = '00000000-0000-0000-0000-00000000000a';

select public.sync(public.person('yusuf', 'Yusuf', 100), public.rec('yusuf', 1, true, 100), 0) as r \gset
select check_that('a device gets back what it sent', jsonb_array_length(:'r'::jsonb->'records') = 1 and :'r'::jsonb->'people'->0->>'name' = 'Yusuf');
select :'r'::jsonb->>'since' as since \gset
select public.sync('[]', '[]', :since) as r \gset
select check_that('nothing new is nothing', :'r'::jsonb->'records' = '[]' and :'r'::jsonb->>'since' = :'since');
select public.sync('[]', public.rec('yusuf', 1, false, 50), :since) as r \gset
select check_that('an older entry is ignored', :'r'::jsonb->'records' = '[]');
select public.sync('[]', public.rec('yusuf', 1, false, 200), :since) as r \gset
select check_that('a newer entry wins, also when undoing', :'r'::jsonb->'records'->0->>'memorized' = 'false');
select public.sync('[]', public.rec('yusuf', 2, true, 99999999999999), :since) as r \gset
select check_that('the future becomes now', (select updated_at < 9999999999999 from records where ayah = 2));
select public.sync('[]', public.rec('nobody', 3, true, 5), 0) as r \gset
select check_that('entries of unknown people are left out', not exists (select 1 from records where ayah = 3));
select must_fail('an ayah that cannot exist', $$select public.sync('[]', public.rec('yusuf', 999, true, 5), 0)$$);

-- Another family.
set test.uid = '00000000-0000-0000-0000-00000000000b';
select check_that('another family sees nothing', (select count(*) from people) = 0 and (select count(*) from records) = 0
  and (public.sync('[]', '[]', 0))->'people' = '[]');
select public.sync(public.person('yusuf', 'Other', 900, true), public.rec('yusuf', 1, true, 900), 0) \g /dev/null
with changed as (update records set memorized = true returning 1) select count(*) as n from changed \gset
select check_that('another family changes nothing', :n = 0);
with gone as (delete from people where not deleted returning 1) select count(*) as n from gone \gset
select check_that('another family deletes nothing', :n = 0);
select must_fail('writing into another account', $$insert into people (account, id, name, color, updated_at) values ('00000000-0000-0000-0000-00000000000a', 'x', 'x', 1, 1)$$);
select must_fail('moving rows into another account', $$update people set account = '00000000-0000-0000-0000-00000000000a', id = 'moved'$$);
select must_fail('more than 50 people', $$insert into people (id, name, color, updated_at) select 'p' || n, 'x', 1, 1 from generate_series(1, 60) n$$);
select must_fail('reading the accounts', 'select * from auth.users');

set test.uid = '00000000-0000-0000-0000-00000000000a';
select check_that('the first family still has everything', (select count(*) from records) = 2 and (select name from people) = 'Yusuf');

-- Nobody signed in.
set test.uid = '';
select must_fail('syncing without an account', $$select public.sync('[]', '[]', 0)$$);
select must_fail('deleting without an account', $$select public.delete_account()$$);
select check_that('no account, no rows', (select count(*) from people) = 0);
reset role;
select check_that('visitors may not touch anything', not has_table_privilege('anon', 'people', 'select,insert,update,delete')
  and not has_table_privilege('anon', 'records', 'select,insert,update,delete')
  and not has_function_privilege('anon', 'sync(jsonb,jsonb,bigint)', 'execute')
  and not has_function_privilege('anon', 'delete_account()', 'execute'));
set role authenticated;

-- Deleting.
set test.uid = '00000000-0000-0000-0000-00000000000a';
select public.sync(public.person('yusuf', '', 1, true), '[]', 0) as r \gset
select check_that('a deleted person is gone, and other devices hear of it', :'r'::jsonb->'people'->0->>'deleted' = 'true'
  and :'r'::jsonb->'records' = '[]' and (select name from people) = '');
select public.sync(public.person('yusuf', 'Yusuf', 9999999), public.rec('yusuf', 1, true, 9999999), 0) as r \gset
select check_that('a deleted person does not come back', :'r'::jsonb->'people'->0->>'deleted' = 'true' and :'r'::jsonb->'records' = '[]');
select public.sync(public.person('maryam', 'Maryam', 5), public.rec('maryam', 1, true, 5), 0) \g /dev/null
select public.delete_account() \g /dev/null
reset role;
select check_that('deleting an account takes all its data, and only its own', (select count(*) from records) = 0
  and (select count(*) from people) = 1 and (select count(*) from auth.users) = 1);
\o
\echo The database works as intended.
