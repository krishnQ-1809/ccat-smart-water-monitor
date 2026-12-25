-- CCat demo schema. Run once in the Supabase SQL editor (safe to re-run).

create table if not exists cat (
  id int primary key default 1,
  name text not null default 'แมวของฉัน',
  weight_kg numeric not null default 4.0,
  daily_goal_ml int null,
  updated_at timestamptz not null default now()
);

create table if not exists events (
  id bigserial primary key,
  client_id uuid unique,
  device_id text not null,
  kind text not null check (kind in ('drink', 'refill')),
  ml numeric not null,
  bowl_ml numeric not null,
  at timestamptz not null default now(),
  is_sample boolean not null default false
);

create table if not exists device_status (
  device_id text primary key,
  weight_g numeric not null,
  ssid text,
  rssi int,
  updated_at timestamptz not null default now()
);

create table if not exists commands (
  id bigserial primary key,
  device_id text not null,
  kind text not null check (kind in ('tare', 'calibrate', 'chirp')),
  arg numeric null,
  created_at timestamptz not null default now(),
  done_at timestamptz null,
  result text null
);

create index if not exists events_at_idx on events (at);

insert into cat (id, name, weight_kg) values (1, 'แมวของฉัน', 4.0)
on conflict do nothing;

-- Row level security (demo level: anon key is public by design)
alter table cat enable row level security;
alter table events enable row level security;
alter table device_status enable row level security;
alter table commands enable row level security;

drop policy if exists "anon select cat" on cat;
create policy "anon select cat" on cat for select to anon using (true);
drop policy if exists "anon update cat" on cat;
create policy "anon update cat" on cat for update to anon using (true) with check (true);

drop policy if exists "anon select events" on events;
create policy "anon select events" on events for select to anon using (true);
drop policy if exists "anon insert events" on events;
create policy "anon insert events" on events for insert to anon with check (true);
drop policy if exists "anon delete sample events" on events;
create policy "anon delete sample events" on events for delete to anon using (is_sample = true);

drop policy if exists "anon select device_status" on device_status;
create policy "anon select device_status" on device_status for select to anon using (true);
drop policy if exists "anon insert device_status" on device_status;
create policy "anon insert device_status" on device_status for insert to anon with check (true);
drop policy if exists "anon update device_status" on device_status;
create policy "anon update device_status" on device_status for update to anon using (true) with check (true);

drop policy if exists "anon select commands" on commands;
create policy "anon select commands" on commands for select to anon using (true);
drop policy if exists "anon insert commands" on commands;
create policy "anon insert commands" on commands for insert to anon with check (true);
drop policy if exists "anon update commands" on commands;
create policy "anon update commands" on commands for update to anon using (true) with check (true);

-- Realtime (skip tables already in the publication so re-runs do not fail)
do $$
declare t text;
begin
  foreach t in array array['events', 'device_status', 'commands', 'cat'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Explicit grants as insurance (Supabase normally grants these already; RLS above still
-- decides which rows anon may touch). Grants are idempotent, so re-running is safe.
grant usage on schema public to anon;
grant select, insert, update, delete on table cat, events, device_status, commands to anon;
grant usage, select on sequence events_id_seq, commands_id_seq to anon;
