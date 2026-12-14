-- Permit only public display-name lookups needed by published-content joins. Email remains service-role-only.
create policy active_contributor_name_read on public.contributors for select to anon, authenticated using (disabled_at is null);
grant select(id,display_name) on public.contributors to anon, authenticated;

-- Award milestone notifications atomically with achievement grants.
create or replace function app_private.refresh_achievements(p_contributor_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare article_count integer; reaction_count integer; added integer;
begin
  select count(*) into article_count from public.posts where contributor_id=p_contributor_id and status='published';
  select count(*) into reaction_count from public.reactions r join public.posts p on p.id=r.post_id where p.contributor_id=p_contributor_id and p.status='published';
  if article_count >= 1 then
    insert into public.contributor_achievements values(p_contributor_id,'first_article',now()) on conflict do nothing;
    get diagnostics added = row_count;
    if added > 0 then insert into public.dashboard_notifications(contributor_id,audience,kind,title,body) values(p_contributor_id,'contributor','achievement_earned','Achievement earned','You earned: First article.'); end if;
  end if;
  if article_count >= 5 then
    insert into public.contributor_achievements values(p_contributor_id,'five_articles',now()) on conflict do nothing;
    get diagnostics added = row_count;
    if added > 0 then insert into public.dashboard_notifications(contributor_id,audience,kind,title,body) values(p_contributor_id,'contributor','achievement_earned','Achievement earned','You earned: Five articles.'); end if;
  end if;
  if reaction_count >= 100 then
    insert into public.contributor_achievements values(p_contributor_id,'hundred_reactions',now()) on conflict do nothing;
    get diagnostics added = row_count;
    if added > 0 then insert into public.dashboard_notifications(contributor_id,audience,kind,title,body) values(p_contributor_id,'contributor','achievement_earned','Achievement earned','You earned: Reader favorite.'); end if;
  end if;
end $$;
revoke all on function app_private.refresh_achievements(uuid) from public, anon, authenticated;
grant execute on function app_private.refresh_achievements(uuid) to service_role;
