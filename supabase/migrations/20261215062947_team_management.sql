begin;

-- A pending row reserves no membership. Its identifier changes on every renewal.
alter table public.team_invitations add column invite_id uuid unique not null default gen_random_uuid(),
  add column expires_at timestamptz not null default (now() + interval '7 days');
alter table public.team_members add column member_id uuid unique not null default gen_random_uuid();
create index invitation_inbox on public.team_invitations(email,expires_at);

create schema if not exists hw_private;
revoke all on schema hw_private from public, anon;
grant usage on schema hw_private to authenticated;

-- One narrow privileged transaction is needed across otherwise private tables.
-- Neither the API nor a direct RPC caller can supply an actor, role or team ID.
create function hw_private.team_portal(command jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  address text;
  op text := command->>'action';
  target uuid := (command->>'id')::uuid;
  ev public.events%rowtype;
  team public.teams%rowtype;
  invite public.team_invitations%rowtype;
  subject uuid;
  tid uuid;
  leader boolean;
  editable boolean;
  state text;
  count_joined integer;
  proposed text := lower(btrim(command->>'email'));
  field text;
  roster jsonb;
  inbox jsonb;
  me jsonb;
begin
  select lower(email) into address from auth.users where id=actor and email_confirmed_at is not null;
  if actor is null or address is null then raise exception 'forbidden' using errcode='42501'; end if;
  if op is null or op not in ('read','accept','decline','leave','profile','edit','invite','renew','cancel','remove','replace')
     or octet_length(command::text)>4096 then raise exception 'invalid_input' using errcode='22023'; end if;

  select * into strict ev from public.events where slug='hackwarts-2027' for share;
  if op <> 'read' then
    -- Order locks as event, actor, team, then invitation. Match register_team's
    -- actor lock and keep the event/user membership PK as the final invariant.
    perform pg_advisory_xact_lock(hashtextextended(actor::text || ev.id::text,0));
    if op in ('accept','decline') then
      select team_id into tid from public.team_invitations where invite_id=target and email=address;
    else
      select team_id into tid from public.team_members where event_id=ev.id and user_id=actor;
    end if;
    select * into team from public.teams where id=tid and event_id=ev.id for update;
    if not found then raise exception 'unavailable' using errcode='42501'; end if;
    leader := team.leader_id=actor;
    select status into state from public.registrations where team_id=tid for share;
    if not ev.registration_enabled or clock_timestamp()<ev.opens_at or clock_timestamp()>=ev.closes_at
       or state is distinct from 'submitted' then raise exception 'locked'; end if;
    if op not in ('accept','decline') then
      perform 1 from public.team_members where team_id=tid and user_id=actor;
      if not found or (not leader and op not in ('leave','profile')) then
        raise exception 'forbidden' using errcode='42501';
      end if;
    end if;
    if op in ('accept','decline','renew','cancel') then
      select * into invite from public.team_invitations where team_id=tid and invite_id=target for update;
      if not found then raise exception 'stale'; end if;
      if op in ('accept','decline') and (invite.email<>address or invite.expires_at<=clock_timestamp())
        then raise exception 'stale'; end if;
    end if;
    if op in ('accept','profile') then
      foreach field in array array['name','college','course','year'] loop
        if jsonb_typeof(command->field) is distinct from 'string' or length(btrim(command->>field)) not between 1 and 180
          then raise exception 'invalid_input' using errcode='22023'; end if;
      end loop;
      if command->>'year' not in ('1st Year','2nd Year','3rd Year','4th Year','Postgraduate')
        then raise exception 'invalid_input' using errcode='22023'; end if;
      if op='accept' then
        if command->>'consent' is distinct from 'on' then raise exception 'invalid_input' using errcode='22023'; end if;
        if exists(select from public.team_members where event_id=ev.id and user_id=actor)
          then raise exception 'already_joined'; end if;
        if (select count(*) from public.team_members where team_id=tid)>=team.size
          then raise exception 'full'; end if;
        insert into public.team_members(event_id,team_id,user_id) values(ev.id,tid,actor);
        insert into public.event_roles(event_id,user_id,role) values(ev.id,actor,'participant') on conflict do nothing;
        delete from public.team_invitations where invite_id=target;
      end if;
      insert into public.profiles(id,full_name,college,course,study_year)
      values(actor,btrim(command->>'name'),btrim(command->>'college'),btrim(command->>'course'),command->>'year')
      on conflict(id) do update set full_name=excluded.full_name,college=excluded.college,
        course=excluded.course,study_year=excluded.study_year;
    elsif op in ('decline','cancel') then
      delete from public.team_invitations where invite_id=target;
    elsif op='edit' then
      if jsonb_typeof(command->'team') is distinct from 'string' or length(btrim(command->>'team')) not between 1 and 180
        or command->>'track' is null or command->>'track' not in ('Innovate','Create','Automate','Beyond')
        then raise exception 'invalid_input' using errcode='22023'; end if;
      update public.teams set name=btrim(command->>'team'),track=command->>'track' where id=tid;
    end if;

    if op in ('remove','leave','replace') then
      select user_id into subject from public.team_members where team_id=tid
        and case when op='leave' then user_id=actor else member_id=target end;
      if subject is null or subject=team.leader_id then raise exception 'forbidden' using errcode='42501'; end if;
      delete from public.team_members where team_id=tid and user_id=subject;
      delete from public.event_roles where event_id=ev.id and user_id=subject and role='participant';
    end if;
    if op in ('invite','replace','renew') then
      if op='renew' then
        proposed := invite.email;
        delete from public.team_invitations where invite_id=target;
      elsif jsonb_typeof(command->'name') is distinct from 'string' or length(btrim(command->>'name')) not between 1 and 180
          or proposed is null or length(proposed)>254 or proposed !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
        then raise exception 'invalid_input' using errcode='22023';
      end if;
      if exists(select from public.team_members m join auth.users u on u.id=m.user_id
                where m.team_id=tid and lower(u.email)=proposed)
        then raise exception 'duplicate'; end if;
      if (select count(*) from public.team_members where team_id=tid)
         + (select count(*) from public.team_invitations where team_id=tid and expires_at>clock_timestamp()) >= team.size
        then raise exception 'full'; end if;
      insert into public.team_invitations(team_id,email,full_name)
        values(tid,proposed,case when op='renew' then invite.full_name else btrim(command->>'name') end);
    end if;
    insert into public.audit_logs(event_id,actor_id,action,record_id)
      values(ev.id,actor,'team.'||op,tid);
  end if;

  -- Recompute membership after the write. Only the leader sees invited emails.
  select t.* into team from public.teams t join public.team_members m on m.team_id=t.id
    where m.event_id=ev.id and m.user_id=actor;
  editable := ev.registration_enabled and clock_timestamp()>=ev.opens_at and clock_timestamp()<ev.closes_at;
  select jsonb_build_object('name',full_name,'college',college,'course',course,'year',study_year)
    into me from public.profiles where id=actor;
  if team.id is not null then
    leader := team.leader_id=actor;
    select status into state from public.registrations where team_id=team.id;
    select count(*) into count_joined from public.team_members where team_id=team.id;
    roster := jsonb_build_object(
      'name',team.name,'track',team.track,'capacity',team.size,'leader',leader,
      'complete',count_joined=team.size,'editable',editable and state='submitted','status',state,
      'members',(select jsonb_agg(jsonb_build_object('name',p.full_name,'leader',m.user_id=team.leader_id,
        'self',m.user_id=actor,'id',case when leader then m.member_id end)
        order by (m.user_id=team.leader_id) desc,p.full_name,m.member_id)
        from public.team_members m join public.profiles p on p.id=m.user_id where m.team_id=team.id),
      'pending',case when leader then coalesce((select jsonb_agg(jsonb_build_object('id',invite_id,
        'name',full_name,'email',email,'expires',least(expires_at,ev.closes_at),
        'expired',clock_timestamp()>=least(expires_at,ev.closes_at)) order by created_at,email)
        from public.team_invitations where team_id=team.id),'[]'::jsonb) else '[]'::jsonb end
    );
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',i.invite_id,'team',t.name,'track',t.track,
    'expires',least(i.expires_at,ev.closes_at),'editable',editable and r.status='submitted')
    order by i.created_at,i.invite_id),'[]'::jsonb) into inbox
    from public.team_invitations i join public.teams t on t.id=i.team_id
      join public.registrations r on r.team_id=t.id
    where i.email=address and t.event_id=ev.id and i.expires_at>clock_timestamp()
      and ev.closes_at>clock_timestamp() and r.status='submitted';
  return jsonb_build_object('profile',me,'team',roster,'invitations',inbox,'deadline',ev.closes_at);
end;
$$;

create function public.team_portal(command jsonb) returns jsonb
language sql security invoker set search_path='' as $$
  select hw_private.team_portal(command);
$$;
revoke all on function hw_private.team_portal(jsonb),public.team_portal(jsonb) from public,anon,authenticated;
grant execute on function hw_private.team_portal(jsonb),public.team_portal(jsonb) to authenticated;
commit;
