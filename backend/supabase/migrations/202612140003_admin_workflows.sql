-- Transactional admin decisions. They are callable only with the Edge Function's service role.
create or replace function app_private.review_application(p_application_id uuid, p_decision text, p_note text, p_admin_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.contributor_applications%rowtype; new_contributor uuid;
begin
  if p_decision not in ('approved','rejected') then raise exception 'invalid decision'; end if;
  select * into a from public.contributor_applications where id=p_application_id for update;
  if not found or a.status <> 'pending' then raise exception 'application is not pending'; end if;
  update public.contributor_applications set status=p_decision::public.application_status, reviewer_id=p_admin_id, reviewed_at=now(), review_note=left(coalesce(p_note,''),2000) where id=a.id;
  if p_decision='approved' then
    insert into public.contributors(application_id,display_name,email,bio,portfolio_url)
    values(a.id,a.display_name,a.email,a.bio,a.portfolio_url) returning id into new_contributor;
    insert into public.dashboard_notifications(contributor_id,audience,kind,title,body,entity_type,entity_id)
    values(new_contributor,'contributor','application_approved','Contributor application approved','Your contributor access is approved. An administrator will issue your publisher key.','application',a.id);
  end if;
  insert into public.admin_audit_log(admin_id,action,entity_type,entity_id,details) values(p_admin_id,'application_'||p_decision,'application',a.id,jsonb_build_object('note',left(coalesce(p_note,''),2000)));
  return new_contributor;
end $$;

create or replace function app_private.moderate_post(p_post_id uuid, p_decision text, p_note text, p_admin_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare p public.posts%rowtype;
begin
  if p_decision not in ('published','rejected','removed') then raise exception 'invalid decision'; end if;
  select * into p from public.posts where id=p_post_id for update;
  if not found or p.status not in ('pending_review','published') then raise exception 'post is not reviewable'; end if;
  if p_decision='published' and (not p.compliance_attested or cardinality(p.source_urls)=0) then raise exception 'compliance attestation and sources required'; end if;
  update public.posts set status=p_decision::public.post_status, moderation_note=left(coalesce(p_note,''),2000), reviewed_by=p_admin_id, reviewed_at=now(), published_at=case when p_decision='published' then coalesce(p.published_at,now()) else null end where id=p.id;
  insert into public.dashboard_notifications(contributor_id,audience,kind,title,body,entity_type,entity_id)
  values(p.contributor_id,'contributor','post_'||p_decision,case when p_decision='published' then 'Article published' else 'Article reviewed' end,
    case when p_decision='published' then 'Your article “'||p.title||'” is now live.' else 'Your article “'||p.title||'” was '||p_decision||'. '||left(coalesce(p_note,''),500) end,'post',p.id);
  if p_decision='published' then perform app_private.refresh_achievements(p.contributor_id); end if;
  insert into public.admin_audit_log(admin_id,action,entity_type,entity_id,details) values(p_admin_id,'post_'||p_decision,'post',p.id,jsonb_build_object('note',left(coalesce(p_note,''),2000)));
end $$;

create or replace function app_private.moderate_listing(p_listing_id uuid, p_decision text, p_note text, p_admin_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare l public.marketplace_listings%rowtype;
begin
  if p_decision not in ('published','rejected','removed') then raise exception 'invalid decision'; end if;
  select * into l from public.marketplace_listings where id=p_listing_id for update;
  if not found or l.status not in ('pending_review','published') then raise exception 'listing is not reviewable'; end if;
  update public.marketplace_listings set status=p_decision::public.listing_status, moderation_note=left(coalesce(p_note,''),2000), reviewed_by=p_admin_id, reviewed_at=now() where id=l.id;
  insert into public.dashboard_notifications(contributor_id,audience,kind,title,body,entity_type,entity_id)
  values(l.contributor_id,'contributor','listing_'||p_decision,'Marketplace listing reviewed',case when p_decision='published' then 'Your listing “'||l.title||'” is now live.' else 'Your listing “'||l.title||'” was '||p_decision||'. '||left(coalesce(p_note,''),500) end,'listing',l.id);
  insert into public.admin_audit_log(admin_id,action,entity_type,entity_id,details) values(p_admin_id,'listing_'||p_decision,'listing',l.id,jsonb_build_object('note',left(coalesce(p_note,''),2000)));
end $$;

revoke all on function app_private.review_application(uuid,text,text,uuid) from public, anon, authenticated;
revoke all on function app_private.moderate_post(uuid,text,text,uuid) from public, anon, authenticated;
revoke all on function app_private.moderate_listing(uuid,text,text,uuid) from public, anon, authenticated;
grant execute on function app_private.review_application(uuid,text,text,uuid) to service_role;
grant execute on function app_private.moderate_post(uuid,text,text,uuid) to service_role;
grant execute on function app_private.moderate_listing(uuid,text,text,uuid) to service_role;
