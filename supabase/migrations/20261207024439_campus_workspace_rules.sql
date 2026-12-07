-- The transcript stays on the device. Only anonymous chat identifiers and turn counts accompany account quota.
alter table private.ai_requests add column if not exists quota_units smallint not null default 1 check(quota_units in (1,2));
create table private.ai_chat_turns (
 user_id uuid references public.profiles(id) on delete cascade,
 chat_id uuid not null,
 turns integer not null check(turns>=0),
 primary key(user_id,chat_id)
);
alter table private.ai_chat_turns enable row level security;
revoke all on private.ai_chat_turns from public,anon,authenticated;
grant select,insert,update on private.ai_chat_turns to service_role;

create or replace function private.ai_policy_access(p_user_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare institution text; affiliation private.ai_affiliations; chosen text; eligible boolean; state text; administrator boolean;
begin
 select institution_id,is_admin into institution,administrator from public.profiles where id=p_user_id;
 if not found then raise exception 'invalid_user'; end if;
 select * into affiliation from private.ai_affiliations where user_id=p_user_id;
 -- An explicit administrative decision takes precedence over automatic verification.
 eligible:=coalesce(institution='esan' and case when affiliation.user_id is not null
   then affiliation.revoked_at is null and affiliation.valid_until>now() and affiliation.verified_at is not null
   else exists(select 1 from auth.users u where u.id=p_user_id and u.email_confirmed_at is not null and lower(split_part(u.email,'@',2))='ue.edu.pe') end,false);
 state:=case when institution is null then 'unknown' when institution<>'esan' then 'external' when eligible then 'verified' when affiliation.revoked_at is not null then 'revoked' when affiliation.valid_until<=now() then 'expired' else 'pending' end;
 select mode into chosen from private.ai_user_settings where user_id=p_user_id;
 return jsonb_build_object('isAdmin',coalesce(administrator,false),'institutionId',institution,'sharedEligible',eligible,'personalRequired',not eligible,'verificationStatus',state,'validUntil',case when eligible then affiliation.valid_until end,'mode',case when eligible then coalesce(chosen,'system') else 'personal' end);
end $$;

create or replace function private.ai_usage_snapshot(p_user_id uuid,p_source text,p_resource text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare at_time timestamptz:=now(); day_start timestamptz; day_end timestamptz; window_count integer; day_count integer; resource_count integer; window_limit integer; day_limit integer; resource_limit integer; retry_at timestamptz:=now(); reason text; lease private.ai_request_locks;
begin
 if p_source is null or p_source not in ('system','personal') or p_resource is null or p_resource not in ('chat','tasks','schedule','key_test') then raise exception 'invalid_ai_scope'; end if;
 day_start:=date_trunc('day',at_time at time zone 'America/Lima') at time zone 'America/Lima';
 day_end:=(date_trunc('day',at_time at time zone 'America/Lima')+interval '1 day') at time zone 'America/Lima';
 window_limit:=case when p_source='system' then 5 else 10 end;
 day_limit:=case when p_source='system' then 20 else 200 end;
 resource_limit:=case p_resource when 'schedule' then case when p_source='system' then 5 else 20 end when 'tasks' then case when p_source='system' then 10 else 50 end when 'key_test' then 10 else day_limit end;
 -- All resources and both modes share these account counters; changing keys does not reset them.
 select coalesce(sum(quota_units),0),coalesce(sum(quota_units) filter(where resource=p_resource),0)
 into day_count,resource_count from private.ai_requests where user_id=p_user_id and created_at>=day_start;
 select coalesce(sum(quota_units),0) into window_count from private.ai_requests where user_id=p_user_id and created_at>at_time-interval '15 minutes';
 if window_count>=window_limit then
   reason:='user_rate_limited';
   select min(t.created_at)+interval '15 minutes' into retry_at from (
     select created_at,sum(quota_units) over(order by created_at,id) as units
     from private.ai_requests where user_id=p_user_id and created_at>at_time-interval '15 minutes'
   ) t where t.units>window_count-window_limit;
 end if;
 if day_count>=day_limit then reason:='daily_limit';retry_at:=greatest(retry_at,day_end); end if;
 if p_resource<>'chat' and resource_count>=resource_limit then reason:='resource_limit';retry_at:=greatest(retry_at,day_end); end if;
 if p_resource='key_test' and (select count(*) from private.ai_requests where user_id=p_user_id and resource='key_test' and created_at>at_time-interval '15 minutes')>=3 then reason:='test_rate_limited';retry_at:=greatest(retry_at,at_time+interval '15 minutes'); end if;
 select * into lease from private.ai_request_locks where user_id=p_user_id and expires_at>at_time;
 if found then reason:='request_in_progress';retry_at:=greatest(retry_at,lease.expires_at); end if;
 return jsonb_build_object('allowed',reason is null,'canSend',reason is null,'reason',reason,'source',p_source,'remaining',greatest(0,window_limit-window_count),'limit',window_limit,'windowSeconds',900,'dailyRemaining',greatest(0,day_limit-day_count),'dailyLimit',day_limit,'resourceRemaining',greatest(0,resource_limit-resource_count),'resourceLimit',resource_limit,'resetAt',day_end,'nextAvailableAt',retry_at,'retryAfterSeconds',greatest(0,ceil(extract(epoch from retry_at-at_time))));
end $$;

-- Runs only in the authenticated Edge Function's server client. Serialize both free and paid turns.
create function private.ai_chat_turn(p_user_id uuid,p_chat_id uuid,p_previous integer,p_source text,p_request_id uuid,p_consume boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare used integer; cost integer; quota jsonb; retry_at timestamptz;
begin
 perform 1 from public.profiles where id=p_user_id for update;
 if not found or p_chat_id is null or p_request_id is null then raise exception 'invalid_chat'; end if;
 select turns into used from private.ai_chat_turns where user_id=p_user_id and chat_id=p_chat_id;
 -- Local history can increase the initial count when upgrading an existing device.
 used:=greatest(coalesce(used,0),least(150,coalesce(p_previous,0)));
 cost:=case when not p_consume then 0 when used>=10 then 2 else 1 end;
 quota:=private.ai_usage_snapshot(p_user_id,p_source,'chat');
 if p_consume then
   if not (quota->>'allowed')::boolean then return quota; end if;
   if (quota->>'dailyRemaining')::int<cost then
     retry_at:=(quota->>'resetAt')::timestamptz;
     return quota||jsonb_build_object('allowed',false,'canSend',false,'reason','daily_limit','nextAvailableAt',retry_at,'retryAfterSeconds',ceil(extract(epoch from retry_at-now())));
   end if;
   if (quota->>'remaining')::int<cost then
     select min(created_at)+interval '15 minutes' into retry_at from private.ai_requests where user_id=p_user_id and created_at>now()-interval '15 minutes';
     return quota||jsonb_build_object('allowed',false,'canSend',false,'reason','user_rate_limited','nextAvailableAt',retry_at,'retryAfterSeconds',ceil(extract(epoch from retry_at-now())));
   end if;
   quota:=private.ai_request_begin(p_user_id,p_source,'chat',p_request_id);
   if not (quota->>'allowed')::boolean then return quota; end if;
   if cost=2 then
     update private.ai_requests set quota_units=2 where id=p_request_id;
     quota:=quota||jsonb_build_object('remaining',(quota->>'remaining')::int-1,'dailyRemaining',(quota->>'dailyRemaining')::int-1,'resourceRemaining',greatest(0,(quota->>'resourceRemaining')::int-1));
   end if;
 end if;
 insert into private.ai_chat_turns(user_id,chat_id,turns) values(p_user_id,p_chat_id,used+1)
 on conflict(user_id,chat_id) do update set turns=excluded.turns;
 return quota||jsonb_build_object('chatTurns',used+1,'units',cost);
end $$;
create function public.ai_chat_turn(p_user_id uuid,p_chat_id uuid,p_previous integer,p_source text,p_request_id uuid,p_consume boolean)
returns jsonb language sql security invoker set search_path='' as $$select private.ai_chat_turn(p_user_id,p_chat_id,p_previous,p_source,p_request_id,p_consume)$$;
revoke all on function private.ai_chat_turn(uuid,uuid,integer,text,uuid,boolean),public.ai_chat_turn(uuid,uuid,integer,text,uuid,boolean) from public,anon,authenticated;
grant execute on function private.ai_chat_turn(uuid,uuid,integer,text,uuid,boolean),public.ai_chat_turn(uuid,uuid,integer,text,uuid,boolean) to service_role;

-- University creation and promotion of an existing pending name are administrator actions.
create function app_private.register_university(p_name text) returns text language plpgsql security definer set search_path='' as $$
declare inst text;
begin
 if auth.uid() is null or not public.is_app_admin() then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if length(trim(p_name)) not between 2 and 120 or coalesce(public.university_name_key(p_name),'')='' then raise exception 'INVALID_UNIVERSITY'; end if;
 insert into public.universities(name,status) values(trim(p_name),'approved')
 on conflict(name_key) do update set status='approved' where public.universities.status<>'rejected'
 returning id into inst;
 if inst is null then raise exception 'UNIVERSITY_UNAVAILABLE'; end if;
 insert into public.institution_rules(institution_id,grade_scale)
 select inst,grade_scale from public.institution_rules where institution_id='esan' on conflict do nothing;
 return inst;
end $$;
create function public.register_university(p_name text) returns text language sql security invoker set search_path='' as $$select app_private.register_university(p_name)$$;
revoke all on function app_private.register_university(text),public.register_university(text) from public,anon;
grant execute on function app_private.register_university(text),public.register_university(text) to authenticated;

create or replace function app_private.publish_curriculum(p_catalog jsonb,p_year integer,p_name text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not app_private.can_moderate(p_catalog->>'institutionId','academic') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if not exists(select 1 from public.universities where id=p_catalog->>'institutionId' and status='approved') then raise exception 'UNIVERSITY_UNAVAILABLE'; end if;
 if coalesce(length(trim(p_catalog->>'key')),0) not between 1 and 120 or coalesce(length(trim(p_catalog->>'version')),0) not between 1 and 160 then raise exception 'INVALID_CURRICULUM'; end if;
 insert into public.curriculum_versions(institution_id,career_key,version,source_hash,source_document,catalog,plan_year,plan_name,published_at)
 values(p_catalog->>'institutionId',p_catalog->>'key',p_catalog->>'version',p_catalog->>'sourceHash',p_catalog->>'source',p_catalog,p_year,nullif(left(p_name,160),''),now());
end $$;
create or replace function private.admin_set_ai_affiliation(p_user_id uuid,p_verified boolean,p_source text default 'manual_review',p_valid_until timestamptz default null) returns void language plpgsql security definer set search_path='' as $$
declare until_at timestamptz:=coalesce(p_valid_until,now()+interval '180 days');
begin
 if auth.uid() is null or not public.is_app_admin() then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_verified is null then raise exception 'INVALID_VERIFICATION'; end if;
 perform 1 from public.profiles where id=p_user_id for update;
 if not found then raise exception 'INVALID_USER'; end if;
 if p_verified then
  if not exists(select 1 from public.profiles where id=p_user_id and institution_id='esan') then raise exception 'ESAN_AFFILIATION_REQUIRED'; end if;
  if p_source is null or p_source not in ('institutional_email','manual_review') or until_at<=now() or until_at>now()+interval '366 days' then raise exception 'INVALID_VERIFICATION'; end if;
  insert into private.ai_affiliations(user_id,verified_at,verified_by,valid_until,verification_source,revoked_at) values(p_user_id,now(),auth.uid(),until_at,p_source,null)
  on conflict(user_id) do update set verified_at=excluded.verified_at,verified_by=excluded.verified_by,valid_until=excluded.valid_until,verification_source=excluded.verification_source,revoked_at=null;
 else
  insert into private.ai_affiliations(user_id,revoked_at,verified_by) values(p_user_id,now(),auth.uid())
  on conflict(user_id) do update set revoked_at=excluded.revoked_at,verified_by=excluded.verified_by;
 end if;
end $$;

-- Registration only needs the names and keys of published ESAN degrees.
create function public.esan_registration_careers() returns table(key text,name text)
language sql stable security definer set search_path='' as $$
 select distinct on (v.career_key) v.career_key,v.catalog->>'nombre' from public.curriculum_versions v
 where v.institution_id='esan' and v.catalog is not null and v.published_at is not null
 order by v.career_key,v.published_at desc,v.version
$$;
revoke all on function public.esan_registration_careers() from public;
grant execute on function public.esan_registration_careers() to anon,authenticated;

create function app_private.adopt_published_career(p_career text) returns void language plpgsql security definer set search_path='' as $$
declare student public.profiles; release public.curriculum_versions;
begin
 select * into student from public.profiles where id=auth.uid() for update;
 if student.id is null or student.institution_id='esan' or student.carrera is not null or student.custom_curriculum_id is not null then raise exception 'CURRICULUM_UNAVAILABLE'; end if;
 select * into release from public.curriculum_versions where institution_id=student.institution_id and career_key=p_career and catalog is not null and published_at is not null order by published_at desc,version limit 1;
 if not found then raise exception 'CURRICULUM_UNAVAILABLE'; end if;
 update public.profiles set carrera=p_career,curriculum_version=release.version,external_career=release.catalog->>'nombre' where id=student.id;
end $$;
create function public.adopt_published_career(p_career text) returns void language sql security invoker set search_path='' as $$select app_private.adopt_published_career(p_career)$$;
revoke all on function app_private.adopt_published_career(text),public.adopt_published_career(text) from public,anon;
grant execute on function app_private.adopt_published_career(text),public.adopt_published_career(text) to authenticated;
notify pgrst,'reload schema';
