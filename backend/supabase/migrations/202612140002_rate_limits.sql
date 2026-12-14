-- Atomic, peppered actor-based rate limits. Retain rows briefly with scheduled cleanup (see README).
create table public.rate_limit_events (
  id bigint generated always as identity primary key,
  action text not null,
  actor_hash text not null check (actor_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
create index rate_limit_lookup_idx on public.rate_limit_events(action, actor_hash, created_at desc);
alter table public.rate_limit_events enable row level security;
revoke all on public.rate_limit_events from anon, authenticated;
grant all on public.rate_limit_events to service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

create or replace function app_private.consume_rate_limit(p_action text, p_actor_hash text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare used integer;
begin
  if p_limit < 1 or p_window_seconds < 1 or p_action !~ '^[a-z_]{1,40}$' or p_actor_hash !~ '^[a-f0-9]{64}$' then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_action || ':' || p_actor_hash, 0));
  select count(*) into used from public.rate_limit_events
    where action=p_action and actor_hash=p_actor_hash
      and created_at > now() - make_interval(secs => p_window_seconds);
  if used >= p_limit then return false; end if;
  insert into public.rate_limit_events(action, actor_hash) values (p_action,p_actor_hash);
  return true;
end $$;
revoke all on function app_private.consume_rate_limit(text,text,integer,integer) from public, anon, authenticated;
grant execute on function app_private.consume_rate_limit(text,text,integer,integer) to service_role;
