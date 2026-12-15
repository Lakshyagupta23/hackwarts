begin;
-- Cut over before the first registration. Never silently discard an earlier roster.
do $$
begin
  if exists(select from public.teams) or exists(select from public.team_invitations)
    then raise exception 'Existing rosters require a separate conversion'; end if;
end $$;

-- Slot 1 reserves the verified leader address. Only the leader has a profile and an account.
create table hw_private.roster_contacts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null, team_id uuid not null,
  slot smallint not null check(slot between 1 and 5),
  email text not null check(email=lower(email) and length(email)<=254 and
    email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  detail jsonb not null default '{}',
  foreign key(event_id,team_id) references public.teams(event_id,id),
  unique(event_id,email), unique(team_id,slot)
);
alter table hw_private.roster_contacts enable row level security;
revoke all on hw_private.roster_contacts from public,anon,authenticated;
alter table public.team_invitations disable trigger mail_invitation;
alter table public.team_members disable trigger mail_membership;

create function hw_private.contact_profile(v jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
begin
  if exists(select from unnest(array['name','college','course','year']) k where
    jsonb_typeof(v->k) is distinct from 'string' or length(btrim(v->>k)) not between 1 and 180)
    or v->>'year' not in ('1st Year','2nd Year','3rd Year','4th Year','Postgraduate')
    then raise exception 'invalid_profile' using errcode='22023'; end if;
  return jsonb_build_object('name',btrim(v->>'name'),'phone',hw_private.contact_number(v),
    'college',btrim(v->>'college'),'course',btrim(v->>'course'),'year',v->>'year');
end $$;
revoke all on function hw_private.contact_profile(jsonb) from public,anon,authenticated;

create or replace function hw_private.create_roster(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  verified_email text;
  ev public.events%rowtype;
  prior public.registrations%rowtype;
  new_team uuid;
  entry public.registrations%rowtype;
  retry_id uuid;
  fingerprint text;
  member jsonb;
  field text;
  email_list text[];
begin
  select lower(email) into verified_email from auth.users
    where id=actor and email_confirmed_at is not null;
  if verified_email is null or verified_email is distinct from payload->>'email' then
    raise exception 'identity_mismatch' using errcode='42501';
  end if;
  if payload is null or jsonb_typeof(payload) <> 'object' or octet_length(payload::text)>16384 then
    raise exception 'invalid_input' using errcode='22023';
  end if;
  retry_id := (payload->>'clientToken')::uuid;
  fingerprint := encode(sha256(convert_to(payload::text,'UTF8')),'hex');
  select * into strict ev from public.events where slug='hackwarts-2027' for share;
  perform pg_advisory_xact_lock(hashtextextended(actor::text || ev.id::text,0));
  select * into prior from public.registrations
    where event_id=ev.id and leader_id=actor and client_token=retry_id;
  if found then
    if prior.payload_digest <> fingerprint then raise exception 'conflict' using errcode='23505'; end if;
    return jsonb_build_object('reference',prior.reference,'replayed',true);
  end if;
  if not ev.registration_enabled or clock_timestamp()<ev.opens_at or clock_timestamp()>=ev.closes_at then
    raise exception 'closed' using errcode='P0001';
  end if;
  foreach field in array array['name','college','course','team','year','track','consent'] loop
    if jsonb_typeof(payload->field) is distinct from 'string'
      or length(btrim(payload->>field)) not between 1 and 180 then
      raise exception 'invalid_input' using errcode='22023';
    end if;
  end loop;
  if retry_id is null or payload->>'consent'<>'on'
    or payload->>'year' not in ('1st Year','2nd Year','3rd Year','4th Year','Postgraduate')
    or jsonb_typeof(payload->'members') is distinct from 'array'
    or jsonb_array_length(payload->'members') not between 2 and 4 then
    raise exception 'invalid_input' using errcode='22023';
  end if;
  insert into public.profiles(id,full_name,college,course,study_year)
    values(actor,payload->>'name',payload->>'college',payload->>'course',payload->>'year')
    on conflict(id) do update set full_name=excluded.full_name, college=excluded.college,
      course=excluded.course, study_year=excluded.study_year;
  insert into public.teams(event_id,leader_id,name,track,size)
    values(ev.id,actor,payload->>'team',payload->>'track',1+jsonb_array_length(payload->'members'))
    returning id into new_team;
  insert into public.team_members values(ev.id,new_team,actor);
  insert into public.event_roles values(ev.id,actor,'participant') on conflict do nothing;
  email_list := array[verified_email];
  insert into hw_private.roster_contacts(event_id,team_id,slot,email)
    values(ev.id,new_team,1,verified_email);
  for member in select value from jsonb_array_elements(payload->'members') loop
    if jsonb_typeof(member->'name') is distinct from 'string' or length(btrim(member->>'name')) not between 1 and 180
       or jsonb_typeof(member->'email') is distinct from 'string' or length(member->>'email')>254
       or member->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
       or lower(member->>'email')=any(email_list) then
      raise exception 'invalid_input' using errcode='22023';
    end if;
    email_list := array_append(email_list,lower(member->>'email'));
    insert into hw_private.roster_contacts(event_id,team_id,slot,email,detail)
      values(ev.id,new_team,cardinality(email_list),lower(member->>'email'),hw_private.contact_profile(member));
  end loop;
  insert into public.registrations(event_id,team_id,leader_id,client_token,payload_digest,consent_version)
    values(ev.id,new_team,actor,retry_id,fingerprint,'leader-v3') returning * into entry;
  insert into public.audit_logs(event_id,actor_id,action,record_id)
    values(ev.id,actor,'registration.created',entry.id);
  return jsonb_build_object('reference',entry.reference,'replayed',false);
end;
$$;

create or replace function hw_private.register_team(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode='42501'; end if;
  result:=hw_private.create_roster(payload);
  if not (result->>'replayed')::boolean then
    update public.profiles set phone=hw_private.contact_number(payload) where id=auth.uid();
  end if;
  return result;
end;
$$;

create or replace view hw_private.roster_people with (security_invoker=true) as
  select m.team_id,m.roster_order,m.user_id=t.leader_id as leader,p.full_name as name,
    lower(u.email) email,p.phone,p.college,p.course,p.study_year as year,'Joined'::text as state,
    null::timestamptz as expires
  from public.team_members m join public.teams t on t.id=m.team_id
    join public.profiles p on p.id=m.user_id join auth.users u on u.id=p.id
  union all
  select c.team_id,c.slot::bigint,false,c.detail->>'name',c.email,c.detail->>'phone',
    c.detail->>'college',c.detail->>'course',c.detail->>'year','Joined'::text,null::timestamptz
    from hw_private.roster_contacts c where c.slot>1;

create or replace view hw_private.applications with (security_invoker=true) as
  select r.id,r.event_id,r.created_at as created,r.reference,r.status,t.name as team,t.track,
    p.college,t.size,coalesce(v.stage,'submitted') as review,
    (select count(*) from hw_private.roster_people m where m.team_id=t.id) as confirmed
  from public.registrations r join public.teams t on t.id=r.team_id
    join public.profiles p on p.id=r.leader_id left join hw_private.reviews v on v.registration_id=r.id;

create or replace function hw_private.audience(ev uuid, segment text) returns table(uid uuid,address text)
language sql stable security invoker set search_path='' as $$
 select u.id,lower(u.email) from public.team_members m join auth.users u on u.id=m.user_id
 join public.registrations r on m.team_id=r.team_id
 where r.event_id=ev and r.leader_id=m.user_id and r.status<>'cancelled' and u.email_confirmed_at is not null
 and (segment='members' or (segment='leaders' and r.leader_id=m.user_id)
   or (segment='shortlisted' and r.status in ('shortlisted','confirmed')) or (segment='waitlisted' and r.status='waitlisted'))
 and not exists(select from hw_private.email_jobs j where j.recipient_hash=sha256(convert_to(lower(u.email),'UTF8')) and j.state='bounced');
$$;

-- Preserve existing staff session gates and audit handling in both decision paths.
do $patch$
declare
  f regprocedure;
  src text;
  marker text:='elsif op=''correct'' then';
begin
  foreach f in array array['hw_private.roster_desk(jsonb)'::regprocedure,'hw_private.admin_tools(jsonb)'::regprocedure] loop
    src:=pg_get_functiondef(f);
    if strpos(src,'count(*) from public.team_members where team_id=')=0 then raise exception 'Unexpected roster check'; end if;
    src:=replace(src,'count(*) from public.team_members where team_id=','count(*) from hw_private.roster_people where team_id=');
    if f='hw_private.admin_tools(jsonb)'::regprocedure then
      if strpos(src,marker)=0 then raise exception 'Unexpected correction path'; end if;
      src:=replace(src,marker,$body$elsif op='correct' and exists(
     select from hw_private.roster_contacts c join public.registrations r on r.team_id=c.team_id
       where r.id=target and c.event_id=ev.id and c.slot>1 and c.email=addr) then
   select c.detail,c.id into before_data,person from hw_private.roster_contacts c
     join public.registrations r on r.team_id=c.team_id
     where r.id=target and c.event_id=ev.id and c.slot>1 and c.email=addr for update of c;
   if not found or before_data is distinct from command->'previous' then raise exception 'conflict'; end if;
   update hw_private.roster_contacts set detail=hw_private.contact_profile(profile) where id=person;
   after_data:=jsonb_build_object('summary',addr||' · member profile');
   before_data:=null;
 $body$||marker);
    end if;
    execute src;
  end loop;
end $patch$;

create or replace function hw_private.team_portal(command jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  op text:=command->>'action';
  ev public.events%rowtype;
  t public.teams%rowtype;
  state text;
  roster jsonb;
  me jsonb;
  people jsonb;
  editable boolean;
  addr text:=lower(btrim(command->>'email'));
  new_slot int;
begin
  if not exists(select from auth.users where id=actor and email_confirmed_at is not null)
    then raise exception 'forbidden' using errcode='42501'; end if;
  if op is null or op not in ('read','profile','edit','add_member','update_member','remove_member')
    or octet_length(command::text)>8192 then raise exception 'invalid_input' using errcode='22023'; end if;
  select * into strict ev from public.events where slug='hackwarts-2027' for share;
  select * into t from public.teams where event_id=ev.id and leader_id=actor for update;
  select status into state from public.registrations where team_id=t.id for share;
  editable:=ev.registration_enabled and clock_timestamp()>=ev.opens_at and clock_timestamp()<ev.closes_at
    and state is not distinct from 'submitted';
  if op<>'read' then
    if t.id is null then raise exception 'forbidden' using errcode='42501'; end if;
    if not editable then raise exception 'locked'; end if;
    if op in ('edit','profile') then
      if command?'size' then raise exception 'invalid_input' using errcode='22023'; end if;
      perform hw_private.manage_roster(command);
      if op='profile' then update public.profiles set phone=hw_private.contact_number(command) where id=actor; end if;
      select * into strict t from public.teams where event_id=ev.id and leader_id=actor;
    else
      if op='remove_member' then
        if t.size<=3 then raise exception 'full'; end if;
        delete from hw_private.roster_contacts where team_id=t.id and slot>1 and id=(command->>'id')::uuid;
        if not found then raise exception 'stale'; end if;
        update public.teams set size=size-1 where id=t.id returning * into t;
      else
        if command->>'consent' is distinct from 'on' or jsonb_typeof(command->'email') is distinct from 'string'
          or length(addr)>254 or addr !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
          then raise exception 'invalid_input' using errcode='22023'; end if;
        if op='add_member' then
          if t.size>=5 then raise exception 'full'; end if;
          select min(n) into new_slot from generate_series(2,5) n where not exists(
            select from hw_private.roster_contacts c where c.team_id=t.id and c.slot=n);
          insert into hw_private.roster_contacts(event_id,team_id,slot,email,detail)
            values(ev.id,t.id,new_slot,addr,hw_private.contact_profile(command));
          update public.teams set size=size+1 where id=t.id returning * into t;
        else
          update hw_private.roster_contacts set email=addr,detail=hw_private.contact_profile(command)
            where team_id=t.id and slot>1 and id=(command->>'id')::uuid;
          if not found then raise exception 'stale'; end if;
        end if;
      end if;
      insert into public.audit_logs(event_id,actor_id,action,record_id) values(ev.id,actor,'team.'||op,t.id);
    end if;
  end if;
  if t.id is not null then
    select jsonb_agg(jsonb_build_object('id',c.id,'leader',p.leader,'self',p.leader,'name',p.name,
      'email',p.email,'phone',p.phone,'college',p.college,'course',p.course,'year',p.year) order by c.slot)
      into people from hw_private.roster_people p join hw_private.roster_contacts c
        on c.team_id=p.team_id and (case when p.leader then c.slot=1 else c.slot=p.roster_order end)
      where p.team_id=t.id;
    me:=people->0;
    roster:=jsonb_build_object('name',t.name,'track',t.track,'capacity',t.size,'leader',true,
      'complete',jsonb_array_length(people)=t.size,'editable',editable,'status',state,'members',people);
  end if;
  return jsonb_build_object('team',roster,'profile',me,'deadline',ev.closes_at);
end $$;
commit;
