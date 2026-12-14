-- Community Tech Publishing backend. Apply with `supabase db push`.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;

create type public.application_status as enum ('pending','approved','rejected');
create type public.post_status as enum ('draft','pending_review','published','rejected','removed');
create type public.listing_status as enum ('pending_review','published','rejected','removed');
create type public.reaction_kind as enum ('like','insightful','helpful');

create table public.contributor_applications (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (length(trim(display_name)) between 2 and 100),
  email text not null,
  bio text not null check (length(trim(bio)) between 20 and 2000),
  portfolio_url text,
  status public.application_status not null default 'pending',
  consent_terms boolean not null check (consent_terms),
  consent_privacy boolean not null check (consent_privacy),
  consent_at timestamptz not null default now(),
  consent_version text not null,
  consent_ip_hash text,
  reviewer_id uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (portfolio_url is null or portfolio_url ~* '^https://')
);
create index applications_status_created_idx on public.contributor_applications(status, created_at desc);
create unique index one_pending_application_per_email on public.contributor_applications(lower(email)) where status='pending';

create table public.contributors (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.contributor_applications(id),
  display_name text not null,
  email text not null,
  bio text not null,
  portfolio_url text,
  approved_at timestamptz not null default now(),
  disabled_at timestamptz,
  created_at timestamptz not null default now()
);

-- Only SHA-256 digests are persisted. Raw publisher tokens are returned once on issuance.
create table public.publisher_credentials (
  id uuid primary key default gen_random_uuid(),
  contributor_id uuid not null references public.contributors(id),
  key_hash text not null unique check (key_hash ~ '^[a-f0-9]{64}$'),
  key_prefix text not null check (length(key_prefix) between 8 and 16),
  label text not null default 'publisher key',
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index publisher_credentials_active_idx on public.publisher_credentials(key_hash) where revoked_at is null;

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  contributor_id uuid not null references public.contributors(id),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(slug) <= 160),
  title text not null check (length(trim(title)) between 8 and 180),
  summary text not null check (length(trim(summary)) between 30 and 500),
  body_markdown text not null check (length(trim(body_markdown)) between 200 and 50000),
  source_urls text[] not null default '{}',
  compliance_attested boolean not null default false,
  compliance_attested_at timestamptz,
  status public.post_status not null default 'draft',
  moderation_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cardinality(source_urls) <= 30),
  check (array_position(source_urls, null) is null),
  check (not compliance_attested or compliance_attested_at is not null)
);
create index posts_public_idx on public.posts(published_at desc) where status='published';
create index posts_contributor_idx on public.posts(contributor_id, created_at desc);

create table public.reactions (
  id bigint generated always as identity primary key,
  post_id uuid not null references public.posts(id) on delete cascade,
  kind public.reaction_kind not null,
  actor_hash text not null check (actor_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  unique(post_id, kind, actor_hash)
);
create index reactions_post_idx on public.reactions(post_id, kind);

create table public.impressions (
  id bigint generated always as identity primary key,
  post_id uuid not null references public.posts(id) on delete cascade,
  actor_hash text not null check (actor_hash ~ '^[a-f0-9]{64}$'),
  bucket_date date not null default (now() at time zone 'utc')::date,
  created_at timestamptz not null default now(),
  unique(post_id, actor_hash, bucket_date)
);
create index impressions_post_day_idx on public.impressions(post_id, bucket_date);

create table public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  contributor_id uuid not null references public.contributors(id),
  title text not null check (length(trim(title)) between 5 and 140),
  description text not null check (length(trim(description)) between 20 and 5000),
  category text not null check (length(trim(category)) between 2 and 60),
  price_label text,
  url text not null check (url ~* '^https://'),
  status public.listing_status not null default 'pending_review',
  moderation_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index listings_public_idx on public.marketplace_listings(created_at desc) where status='published';

create table public.dashboard_notifications (
  id uuid primary key default gen_random_uuid(),
  contributor_id uuid references public.contributors(id) on delete cascade,
  audience text not null check (audience in ('contributor','admin')),
  kind text not null,
  title text not null,
  body text not null,
  entity_type text,
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check ((audience='contributor' and contributor_id is not null) or audience='admin')
);
create index notifications_contributor_idx on public.dashboard_notifications(contributor_id, created_at desc) where audience='contributor';
create index notifications_admin_idx on public.dashboard_notifications(created_at desc) where audience='admin';

create table public.achievement_definitions (
  code text primary key,
  name text not null,
  description text not null,
  threshold integer not null check (threshold > 0)
);
insert into public.achievement_definitions(code,name,description,threshold) values
 ('first_article','First article','Published your first article.',1),
 ('five_articles','Five articles','Published five articles.',5),
 ('hundred_reactions','Reader favorite','Received 100 reactions across published articles.',100)
on conflict do nothing;
create table public.contributor_achievements (
  contributor_id uuid not null references public.contributors(id) on delete cascade,
  achievement_code text not null references public.achievement_definitions(code),
  earned_at timestamptz not null default now(),
  primary key(contributor_id, achievement_code)
);

create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_created_idx on public.admin_audit_log(created_at desc);

-- Client-facing direct SQL is intentionally read-only and limited to published content.
alter table public.contributor_applications enable row level security;
alter table public.contributors enable row level security;
alter table public.publisher_credentials enable row level security;
alter table public.posts enable row level security;
alter table public.reactions enable row level security;
alter table public.impressions enable row level security;
alter table public.marketplace_listings enable row level security;
alter table public.dashboard_notifications enable row level security;
alter table public.achievement_definitions enable row level security;
alter table public.contributor_achievements enable row level security;
alter table public.admin_audit_log enable row level security;

create policy published_posts_read on public.posts for select to anon, authenticated using (status='published');
create policy published_listings_read on public.marketplace_listings for select to anon, authenticated using (status='published');
create policy published_reactions_read on public.reactions for select to anon, authenticated using (exists(select 1 from public.posts p where p.id=post_id and p.status='published'));
create policy achievement_definitions_read on public.achievement_definitions for select to anon, authenticated using (true);
create policy earned_achievements_read on public.contributor_achievements for select to anon, authenticated using (exists(select 1 from public.contributors c where c.id=contributor_id and c.disabled_at is null));
-- No direct client write policies. Edge Functions use service role only after their own validation.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.posts, public.marketplace_listings, public.reactions, public.achievement_definitions, public.contributor_achievements to anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- Only trusted service-role processes may call this helper; it rewards deterministic milestones.
create or replace function app_private.refresh_achievements(p_contributor_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare article_count integer; reaction_count integer;
begin
  select count(*) into article_count from public.posts where contributor_id=p_contributor_id and status='published';
  select count(*) into reaction_count from public.reactions r join public.posts p on p.id=r.post_id where p.contributor_id=p_contributor_id and p.status='published';
  if article_count >= 1 then insert into public.contributor_achievements values(p_contributor_id,'first_article',now()) on conflict do nothing; end if;
  if article_count >= 5 then insert into public.contributor_achievements values(p_contributor_id,'five_articles',now()) on conflict do nothing; end if;
  if reaction_count >= 100 then insert into public.contributor_achievements values(p_contributor_id,'hundred_reactions',now()) on conflict do nothing; end if;
end $$;
revoke all on function app_private.refresh_achievements(uuid) from public, anon, authenticated;
grant usage on schema app_private to service_role;
grant execute on function app_private.refresh_achievements(uuid) to service_role;

-- Basic updated_at maintenance.
create or replace function app_private.touch_updated_at() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
create trigger applications_touch before update on public.contributor_applications for each row execute function app_private.touch_updated_at();
create trigger posts_touch before update on public.posts for each row execute function app_private.touch_updated_at();
create trigger listings_touch before update on public.marketplace_listings for each row execute function app_private.touch_updated_at();
