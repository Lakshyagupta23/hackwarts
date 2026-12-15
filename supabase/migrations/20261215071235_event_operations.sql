-- Reviews are internal. A recommendation never changes the participant's result.
alter table public.audit_logs add column before_value jsonb, add column after_value jsonb,
  add column reason text check(length(reason) between 5 and 220);
create table hw_private.reviews (
  registration_id uuid primary key references public.registrations(id),
  stage text not null check(stage in ('submitted','under_review','waitlisted','shortlisted','not_selected'))
);
create table hw_private.notices (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id),
  audience text not null check(audience in ('leaders','members','shortlisted')),
  message text not null check(length(btrim(message)) between 1 and 800),
  created_at timestamptz not null default now(),
  withdrawn boolean not null default false
);
create index notice_event on hw_private.notices(event_id,created_at desc);
create table hw_private.journal (
  team_id uuid references public.teams(id),
  version integer check(version>0),
  project text not null check(length(project)<=90),
  idea text not null check(length(idea)<=2200),
  link text not null check(link='' or (length(link)<=500 and link ~ '^https://[^[:space:]]+$')),
  author uuid not null references auth.users(id),
  saved timestamptz not null default now(),
  primary key(team_id,version)
);
alter table hw_private.reviews enable row level security;
alter table hw_private.notices enable row level security;
alter table hw_private.journal enable row level security;
revoke all on hw_private.reviews,hw_private.journal,hw_private.notices from public,anon,authenticated;

create function hw_private.common_room(command jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  t public.teams%rowtype;
  ver integer;
  state text;
begin
  if not exists(select from auth.users where id=actor and email_confirmed_at is not null) then
    raise exception 'forbidden' using errcode='42501';
  end if;
  select team.* into t from public.teams team
    join public.events e on e.id=team.event_id
    join public.team_members m on m.team_id=team.id
    where m.user_id=actor and e.slug='hackwarts-2027' for update of team;
  if t.id is null or not exists(select from public.team_members where team_id=t.id and user_id=actor)
    then raise exception 'forbidden' using errcode='42501'; end if;
  select status into state from public.registrations where team_id=t.id for share;
  if state is null or state='cancelled' then raise exception 'forbidden' using errcode='42501'; end if;
  if command->>'action'='save' then
    select coalesce(max(version),0) into ver from hw_private.journal where team_id=t.id;
    if t.id is distinct from (command->>'team')::uuid or ver is distinct from (command->>'version')::integer then
      raise exception 'conflict';
    end if;
    insert into hw_private.journal(team_id,version,project,idea,link,author)
      values(t.id,ver+1,command->>'project',command->>'idea',command->>'link',actor);
  elsif command->>'action' is distinct from 'room' then raise exception 'unknown'; end if;
  return jsonb_build_object('team',t.id,'name',t.name,'status',state,
    'draft',(select jsonb_build_object('project',project,'idea',idea,'link',link,'version',version,'saved',saved)
      from hw_private.journal where team_id=t.id order by version desc limit 1),
    'notices',coalesce((select jsonb_agg(n) from (select message,created_at from hw_private.notices
      where event_id=t.event_id and not withdrawn and (audience='members' or
      (audience='leaders' and actor=t.leader_id) or (audience='shortlisted' and state in ('shortlisted','confirmed')))
      order by created_at desc limit 20) n),'[]'::jsonb),
    'dates',(select jsonb_build_array(opens_at,closes_at,starts_at,ends_at) from public.events where id=t.event_id));
end;
$$;

-- This view is private, read only by the owner of the guarded desk function.
create view hw_private.applications with (security_invoker=true) as
  select r.id,r.event_id,r.created_at as created,r.reference,r.status,t.name as team,t.track,
    p.college,t.size,coalesce(v.stage,'submitted') as review,
    (select count(*) from public.team_members m where m.team_id=t.id) as confirmed
  from public.registrations r join public.teams t on t.id=r.team_id
    join public.profiles p on p.id=r.leader_id left join hw_private.reviews v on v.registration_id=r.id;
revoke all on hw_private.applications from public,anon,authenticated;

create function hw_private.event_desk(command jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  ev public.events%rowtype;
  actor uuid:=auth.uid();
  op text:=command->>'action';
  target uuid:=(command->>'id')::uuid;
  why text:=btrim(command->>'reason');
  admin boolean;
  staff boolean;
  old_data jsonb;
  new_data jsonb;
  prev text;
  needle text:=lower(coalesce(command->>'query',''));
  filter_stage text:=coalesce(command->>'status','');
  page_no integer:=coalesce((command->>'page')::int,0);
  result_rows jsonb;
  total_count int;
begin
  if auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'forbidden' using errcode='42501'; end if;
  select * into strict ev from public.events where slug='hackwarts-2027';
  select bool_or(role='super_admin'),bool_or(role in ('super_admin','organizer')) into admin,staff
    from public.event_roles where event_id=ev.id and user_id=actor and role in ('organizer','reviewer','super_admin');
  if staff is null or (not staff and op not in ('list','review')) or (not admin and op in ('export','schedule'))
    then raise exception 'forbidden' using errcode='42501'; end if;
  if op is null or op not in ('list','review','publish','withdraw','pause','schedule','export')
    or page_no not between 0 and 10000 or length(needle)>90 or length(filter_stage)>24
    or (op<>'list' and (why is null or length(why) not between 5 and 220))
    then raise exception 'invalid_input' using errcode='22023'; end if;

  if op in ('list','export') then
    with filtered as (
      select * from hw_private.applications where event_id=ev.id
      and (filter_stage='' or review=filter_stage)
      and (needle='' or strpos(lower(team||' '||college||' '||reference||' '||track),needle)>0)
    ), page as (
      select * from filtered order by created desc,id
        limit 20 offset page_no*20
    ) select coalesce(jsonb_agg(to_jsonb(page)-'event_id' order by created desc,id),'[]'::jsonb),
      (select count(*) from filtered) into result_rows,total_count from page;
    if op='list' then
      return jsonb_build_object('staff',staff,'admin',admin,'rows',result_rows,'matches',total_count,
        'enabled',ev.registration_enabled,'dates',jsonb_build_array(ev.opens_at,ev.closes_at,ev.starts_at,ev.ends_at),
        'summary',(select jsonb_build_object('teams',count(*),'members',coalesce(sum(confirmed),0),
            'incomplete',count(*) filter(where confirmed<size),'waiting',count(*) filter(where review='submitted'))
          from hw_private.applications where event_id=ev.id),
        'tracks',(select jsonb_object_agg(track,n) from (select track,count(*) n from hw_private.applications
          where event_id=ev.id group by track) s),
        'colleges',(select jsonb_object_agg(college,n) from (select college,count(*) n from hw_private.applications
          where event_id=ev.id group by college order by count(*) desc,college limit 8) s),
        'days',(select jsonb_object_agg(day,n) from (select (created at time zone 'Asia/Kolkata')::date as day,count(*) n
          from hw_private.applications where event_id=ev.id group by 1 order by 1 desc limit 7) s),
        'notices',case when staff then (select jsonb_agg(n) from (select id,message,audience from hw_private.notices
          where event_id=ev.id and not withdrawn order by created_at desc limit 20) n) end);
    end if;
    target:=ev.id;
    new_data:=jsonb_build_object('page',page_no,'entries',(select jsonb_agg(x->'id') from jsonb_array_elements(result_rows) x));
  elsif op='review' then
    perform 1 from public.registrations where id=target and event_id=ev.id and status in ('submitted','under_review') for update;
    if not found then raise exception 'unavailable'; end if;
    select coalesce((select stage from hw_private.reviews where registration_id=target),'submitted') into prev;
    if prev is distinct from command->>'previous' then raise exception 'conflict'; end if;
    insert into hw_private.reviews values(target,command->>'status')
      on conflict(registration_id) do update set stage=excluded.stage;
    old_data:=to_jsonb(prev); new_data:=command->'status';
  elsif op in ('pause','schedule') then
    select * into ev from public.events where id=ev.id for update;
    target:=ev.id;
    old_data:=to_jsonb(ev);
    if op='pause' then
      update public.events set registration_enabled=false where id=ev.id returning to_jsonb(events) into new_data;
    else
      if ev.registration_enabled then raise exception 'pause_first'; end if;
      update public.events set opens_at=(command->>'open')::timestamptz, closes_at=(command->>'close')::timestamptz,
        starts_at=(command->>'start')::timestamptz,ends_at=(command->>'end')::timestamptz
        where id=ev.id returning to_jsonb(events) into new_data;
    end if;
  elsif op='publish' then
    insert into hw_private.notices(event_id,message,audience)
      values(ev.id,btrim(command->>'message'),command->>'audience') returning id,to_jsonb(notices) into target,new_data;
  elsif op='withdraw' then
    update hw_private.notices set withdrawn=true where id=target and event_id=ev.id and not withdrawn
      returning to_jsonb(notices) into new_data;
    if not found then raise exception 'unavailable'; end if;
    old_data:=new_data||'{"withdrawn":false}'::jsonb;
  end if;
  insert into public.audit_logs(event_id,actor_id,action,record_id,reason,before_value,after_value)
    values(ev.id,actor,'desk.'||op,target,why,old_data,new_data);
  if op='export' then return result_rows; end if;
  return jsonb_build_object('ok',true);
end;
$$;

create function public.common_room(command jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select hw_private.common_room(command) $$;
create function public.event_desk(command jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select hw_private.event_desk(command) $$;
revoke all on function hw_private.common_room(jsonb),hw_private.event_desk(jsonb),public.common_room(jsonb),public.event_desk(jsonb) from public,anon,authenticated;
grant execute on function hw_private.common_room(jsonb),hw_private.event_desk(jsonb),public.common_room(jsonb),public.event_desk(jsonb) to authenticated;
