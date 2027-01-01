-- Progress of a family, kept for all their devices. One account per family.
-- Paste this file into the SQL editor of Supabase and run it once.
-- Times are milliseconds since 1970, as in the app. Tested by npm run test:db.

create sequence public.changes;

create table public.people (
  account uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_]{1,64}$'),
  name text not null check (char_length(name) <= 20 and (deleted or name <> '')),
  color smallint not null check (color between 0 and 99),
  deleted boolean not null default false, -- kept, so that other devices hear of it
  updated_at bigint not null check (updated_at >= 0),
  change bigint not null default nextval('public.changes'),
  primary key (account, id)
);

create table public.records (
  account uuid not null default auth.uid(),
  person text not null,
  surah smallint not null check (surah between 1 and 114),
  ayah smallint not null check (ayah between 1 and 286),
  memorized boolean not null,
  reviewed_at bigint not null check (reviewed_at >= 0),
  days smallint not null check (days in (7, 14, 30)),
  updated_at bigint not null check (updated_at >= 0),
  change bigint not null default nextval('public.changes'),
  primary key (account, person, surah, ayah),
  foreign key (account, person) references public.people on delete cascade
);

create index on public.people (account, change);
create index on public.records (account, change);

-- Everyone reaches the rows of their own account only.
alter table public.people enable row level security;
alter table public.records enable row level security;
create policy "own family" on public.people to authenticated
  using (account = (select auth.uid())) with check (account = (select auth.uid()));
create policy "own family" on public.records to authenticated
  using (account = (select auth.uid())) with check (account = (select auth.uid()));

revoke all on public.people, public.records from public, anon, authenticated;
revoke all on sequence public.changes from public, anon, authenticated;
grant select, insert, update, delete on public.people, public.records to authenticated;
grant usage on sequence public.changes to authenticated;

-- So that nobody can fill the database.
create function public.limit_people() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.people where account = new.account) >= 50 then
    raise exception 'too many people';
  end if;
  return new;
end $$;
create trigger limit_people before insert on public.people
  for each row execute function public.limit_people();

-- Takes what changed on a device and returns what changed since its last call.
-- The newest entry wins. Times in the future become now, because such an entry
-- could never be corrected.
create function public.sync(changed_people jsonb, changed_records jsonb, since bigint)
returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  now_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000);
  result jsonb;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  -- One device at a time, or a change could get a number that another device
  -- has already passed.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));

  insert into public.people as old (account, id, name, color, deleted, updated_at)
  select me, p.id, case when p.deleted then '' else p.name end, p.color,
         p.deleted, least(p.updated_at, now_ms)
  from jsonb_to_recordset(changed_people)
    as p (id text, name text, color smallint, deleted boolean, updated_at bigint)
  -- Checked here as well: the limit on people counts before it is known that
  -- a row exists already.
  where not exists (
    select 1 from public.people known
    where known.account = me and known.id = p.id
      and (known.deleted or (not p.deleted and known.updated_at >= p.updated_at))
  )
  on conflict (account, id) do update
  set name = excluded.name, color = excluded.color, deleted = excluded.deleted,
      updated_at = excluded.updated_at, change = nextval('public.changes')
  where not old.deleted and (excluded.deleted or excluded.updated_at > old.updated_at);

  delete from public.records r using public.people p
  where r.account = me and p.account = me and p.id = r.person and p.deleted;

  insert into public.records as old
    (account, person, surah, ayah, memorized, reviewed_at, days, updated_at)
  select me, r.person, r.surah, r.ayah, r.memorized,
         least(r.reviewed_at, now_ms), r.days, least(r.updated_at, now_ms)
  from jsonb_to_recordset(changed_records)
    as r (person text, surah smallint, ayah smallint, memorized boolean,
          reviewed_at bigint, days smallint, updated_at bigint)
  join public.people p on p.account = me and p.id = r.person and not p.deleted
  on conflict (account, person, surah, ayah) do update
  set memorized = excluded.memorized, reviewed_at = excluded.reviewed_at,
      days = excluded.days, updated_at = excluded.updated_at,
      change = nextval('public.changes')
  where excluded.updated_at > old.updated_at;

  select jsonb_build_object(
    'people', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'color', color,
        'deleted', deleted, 'updated_at', updated_at) order by change)
      from public.people where account = me and change > since), '[]'),
    'records', coalesce((
      select jsonb_agg(jsonb_build_object('person', person, 'surah', surah, 'ayah', ayah,
        'memorized', memorized, 'reviewed_at', reviewed_at, 'days', days,
        'updated_at', updated_at) order by change)
      from public.records where account = me and change > since), '[]'),
    'since', greatest(since,
      (select max(change) from public.people where account = me),
      (select max(change) from public.records where account = me))
  ) into result;
  return result;
end $$;

-- Deletes the account with everything in it. Needs the rights of the owner,
-- because accounts are in a table of Supabase itself.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.sync(jsonb, jsonb, bigint), public.delete_account(),
  public.limit_people() from public, anon, authenticated;
grant execute on function public.sync(jsonb, jsonb, bigint), public.delete_account()
  to authenticated;
