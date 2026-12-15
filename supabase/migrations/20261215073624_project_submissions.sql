-- No live dates or reviewer assignments are seeded.
create table hw_private.submission_windows (
  event_id uuid references public.events(id),
  round_key text check(round_key in ('round1','final')),
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  check(opens_at<closes_at),
  primary key(event_id,round_key)
);
create table hw_private.project_files (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id),
  round_key text not null check(round_key in ('round1','final')),
  author uuid not null references auth.users(id),
  digest text not null check(digest ~ '^[a-f0-9]{64}$'),
  bytes integer not null check(bytes between 16 and 2097152),
  created_at timestamptz not null default now(),
  state text not null default 'pending' check(state in ('pending','ready','deleting')),
  unique(team_id,round_key,id),
  unique(team_id,round_key,digest)
);
create table hw_private.submission_versions (
  team_id uuid references public.teams(id),
  round_key text check(round_key in ('round1','final')),
  version integer check(version>0),
  author uuid not null references auth.users(id),
  saved_at timestamptz not null default clock_timestamp(),
  fields jsonb not null,
  file_id uuid,
  foreign key(team_id,round_key,file_id) references hw_private.project_files(team_id,round_key,id),
  primary key(team_id,round_key,version)
);
create table hw_private.submissions (
  team_id uuid,
  round_key text,
  version integer not null,
  receipt uuid unique not null default gen_random_uuid(),
  submitted_at timestamptz not null default clock_timestamp(),
  leader uuid not null references auth.users(id),
  primary key(team_id,round_key),
  foreign key(team_id,round_key,version) references hw_private.submission_versions(team_id,round_key,version)
);
create index submission_version_attachments on hw_private.submission_versions(file_id) where file_id is not null;
create index project_file_expiry on hw_private.project_files(created_at);
create table hw_private.submission_readers (
  team_id uuid,
  round_key text,
  reviewer uuid references auth.users(id),
  primary key(team_id,round_key,reviewer),
  foreign key(team_id,round_key) references hw_private.submissions(team_id,round_key)
);
create index project_files_age on hw_private.project_files(created_at);
create index version_files on hw_private.submission_versions(file_id);
alter table hw_private.submission_windows enable row level security;
alter table hw_private.project_files enable row level security;
alter table hw_private.submission_versions enable row level security;
alter table hw_private.submissions enable row level security;
alter table hw_private.submission_readers enable row level security;
revoke all on hw_private.submission_windows,hw_private.project_files,hw_private.submission_versions,
  hw_private.submissions,hw_private.submission_readers from public,anon,authenticated;

-- Only the trusted file worker can write objects or verify upload completion.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
      values('hackwarts-decks','hackwarts-decks',false,2097152,array['application/pdf']);
  end if;
end;
$$;

create function public.deck_maintenance(op text, target uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; candidates uuid[];
begin
  if op='ready' then
    update hw_private.project_files set state='ready' where id=target and state in ('pending','ready');
    if not found then raise exception 'unavailable'; end if;
  elsif op='cleanup' then
    -- Recheck references in a fresh statement after acquiring the file locks.
    select array_agg(id) into candidates from (
      select f.id from hw_private.project_files f where created_at<now()-interval '24 hours'
        and not exists(select from hw_private.submission_versions v where v.file_id=f.id)
        order by created_at limit 20 for update skip locked
    ) locked;
    with marked as (
      update hw_private.project_files f set state='deleting' where f.id=any(candidates)
        and not exists(select from hw_private.submission_versions v where v.file_id=f.id) returning f.id
    ) select coalesce(jsonb_agg(id),'[]'::jsonb) into result from marked;
    return result;
  elsif op='removed' then
    delete from hw_private.project_files where id=target and state='deleting';
  else raise exception 'invalid_action'; end if;
  return '{}'::jsonb;
end;
$$;
revoke all on function public.deck_maintenance(text,uuid) from public,anon,authenticated;
grant execute on function public.deck_maintenance(text,uuid) to service_role;

create function hw_private.project_portal(command jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  op text:=command->>'action';
  stage text:=command->>'round';
  ev uuid;
  t public.teams%rowtype;
  win hw_private.submission_windows%rowtype;
  latest hw_private.submission_versions%rowtype;
  frozen hw_private.submissions%rowtype;
  attachment hw_private.project_files%rowtype;
  reg text;
  editable boolean;
  admin boolean;
  reviewing boolean:=false;
  payload jsonb:=command->'fields';
  key text;
  prior integer;
  fid uuid:=(command->>'file')::uuid;
  previous jsonb;
begin
  if not exists(select from auth.users where id=actor and email_confirmed_at is not null)
    then raise exception 'forbidden' using errcode='42501'; end if;
  if op is null or op not in ('read','save','freeze','history','reserve','download','inspect','window','schedule')
     or stage is null or stage not in ('round1','final') or octet_length(command::text)>49152
    then raise exception 'invalid_input' using errcode='22023'; end if;
  select id into strict ev from public.events where slug='hackwarts-2027' for share;
  if op in ('inspect','window','schedule') then
    if auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'forbidden' using errcode='42501'; end if;
    select exists(select from public.event_roles where user_id=actor and event_id=ev and role='super_admin') into admin;
    if not admin and not exists(select from public.event_roles where user_id=actor and event_id=ev and role in ('reviewer','organizer'))
      then raise exception 'forbidden' using errcode='42501'; end if;
  end if;
  if op='schedule' then
    if not admin then raise exception 'forbidden' using errcode='42501'; end if;
    select * into win from hw_private.submission_windows where event_id=ev and round_key=stage;
    return jsonb_build_object('window',to_jsonb(win),'received',(select count(*) from hw_private.submissions s
      join public.teams team on s.team_id=team.id where team.event_id=ev and s.round_key=stage));
  elsif op='window' then
    if not admin then raise exception 'forbidden' using errcode='42501'; end if;
    if length(btrim(coalesce(command->>'reason',''))) not between 5 and 220 then raise exception 'invalid_input' using errcode='22023'; end if;
    perform pg_advisory_xact_lock(hashtextextended(ev::text||stage,0));
    select to_jsonb(w) into previous from hw_private.submission_windows w where event_id=ev and round_key=stage for update;
    insert into hw_private.submission_windows values(ev,stage,(command->>'open')::timestamptz,(command->>'close')::timestamptz)
      on conflict(event_id,round_key) do update set opens_at=excluded.opens_at,closes_at=excluded.closes_at
      returning * into win;
    insert into public.audit_logs(event_id,actor_id,action,record_id,before_value,after_value,reason)
      values(ev,actor,'submission.window',ev,previous,to_jsonb(win),command->>'reason');
    return to_jsonb(win);
  end if;
  select * into win from hw_private.submission_windows where event_id=ev and round_key=stage for share;
  if op='inspect' then
    select team.* into t from public.teams team join public.registrations r on r.team_id=team.id
      where r.id=(command->>'entry')::uuid and team.event_id=ev;
    if t.id is null or (not admin and not exists(select from hw_private.submission_readers
      where team_id=t.id and round_key=stage and reviewer=actor)) then
      raise exception 'forbidden' using errcode='42501'; end if;
    reviewing:=true;
  else
    select team.* into t from public.teams team join public.team_members m on m.team_id=team.id
      where team.event_id=ev and m.user_id=actor for update of team;
    if t.id is null or not exists(select from public.team_members where team_id=t.id and user_id=actor)
      or (op<>'read' and t.id is distinct from (command->>'team')::uuid)
      then raise exception 'forbidden' using errcode='42501'; end if;
  end if;
  select status into reg from public.registrations where team_id=t.id for share;
  if reg is null or reg='cancelled' then raise exception 'forbidden' using errcode='42501'; end if;
  select * into frozen from hw_private.submissions where team_id=t.id and round_key=stage;
  if reviewing and frozen.receipt is null then return jsonb_build_object('receipt',null,'window',to_jsonb(win)); end if;
  select * into latest from hw_private.submission_versions where team_id=t.id and round_key=stage
    and (not reviewing or version=frozen.version) order by version desc limit 1;
  prior:=coalesce(latest.version,0);
  editable:=win.event_id is not null and clock_timestamp()>=win.opens_at and clock_timestamp()<win.closes_at
    and frozen.receipt is null and (stage='round1' or reg='confirmed');
  if op in ('save','freeze','reserve') then
    if op='freeze' and actor<>t.leader_id then raise exception 'forbidden' using errcode='42501'; end if;
    if op='freeze' and frozen.receipt is not null and frozen.version=(command->>'version')::integer then
      return to_jsonb(frozen)-'leader';
    end if;
    if not editable then raise exception 'locked'; end if;
    if op='reserve' then
      select * into attachment from hw_private.project_files where team_id=t.id and round_key=stage
        and digest=command->>'digest' and state<>'deleting' for update;
      if not found then
        if (select count(*) from hw_private.project_files where team_id=t.id and round_key=stage)>=10
          then raise exception 'file_limit'; end if;
        insert into hw_private.project_files(team_id,round_key,author,digest,bytes)
          values(t.id,stage,actor,command->>'digest',(command->>'bytes')::integer) returning * into attachment;
      else
        -- Renew the retry window before the worker checks for abandoned files.
        update hw_private.project_files set created_at=now() where id=attachment.id;
      end if;
      return jsonb_build_object('file',attachment.id,'ready',attachment.state='ready');
    end if;
    if prior is distinct from (command->>'version')::integer then raise exception 'conflict'; end if;
    if op='save' then
      if jsonb_typeof(payload) is distinct from 'object' or payload-array['project','problem','solution','originality',
        'stack','repository','prototype','presentation','demo']::text[] <> '{}'::jsonb
        then raise exception 'invalid_input' using errcode='22023'; end if;
      foreach key in array array['project','problem','solution','originality','stack','repository','prototype','presentation','demo'] loop
        if jsonb_typeof(payload->key) is distinct from 'string' or length(payload->>key)>
          (case when key='project' then 120 when key in ('problem','solution','originality') then 2200 else 500 end)
          then raise exception 'invalid_input' using errcode='22023'; end if;
      end loop;
      if fid is not null then
        perform 1 from hw_private.project_files where id=fid and team_id=t.id and round_key=stage
          and state='ready' for update;
        if not found then raise exception 'invalid_file' using errcode='22023'; end if;
      end if;
      if latest.fields is distinct from payload or latest.file_id is distinct from fid then
        insert into hw_private.submission_versions values(t.id,stage,prior+1,actor,clock_timestamp(),payload,fid)
          returning * into latest;
      end if;
    else
      if prior=0 then raise exception 'incomplete'; end if;
      foreach key in array array['project','problem','solution','originality','stack','repository','prototype','presentation','demo'] loop
        if key in ('repository','prototype','presentation','demo') then
          if latest.fields->>key='' and (key in ('demo','prototype') or (key='presentation' and latest.file_id is not null)) then continue; end if;
          if latest.fields->>key !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*[.][a-zA-Z]{2,}([/?#][^[:space:]]*)?$' then raise exception 'incomplete'; end if;
        elsif btrim(latest.fields->>key,E' \t\n\r')='' then raise exception 'incomplete'; end if;
      end loop;
      if clock_timestamp()>=win.closes_at then raise exception 'locked'; end if;
      insert into hw_private.submissions(team_id,round_key,version,leader) values(t.id,stage,prior,actor)
        returning * into frozen;
      insert into public.audit_logs(event_id,actor_id,action,record_id,after_value)
        values(ev,actor,'submission.'||stage,frozen.receipt,jsonb_build_object('team',t.id,'version',prior));
      return to_jsonb(frozen)-'leader';
    end if;
  elsif op='history' then
    select * into latest from hw_private.submission_versions where team_id=t.id and round_key=stage and version=(command->>'version')::integer;
    if not found then raise exception 'unavailable'; end if;
    return to_jsonb(latest)-'author';
  elsif op='download' then
    if not exists(select from hw_private.submission_versions where team_id=t.id and round_key=stage and file_id=fid)
      then raise exception 'forbidden' using errcode='42501'; end if;
    return jsonb_build_object('file',fid);
  end if;
  return jsonb_build_object('team',t.id,'name',t.name,'leader',actor=t.leader_id,'round',stage,
    'editable',editable and not reviewing,'eligible',stage='round1' or reg='confirmed',
    'window',to_jsonb(win),'version',coalesce(latest.version,0),'fields',latest.fields,'file',latest.file_id,
    'receipt',frozen.receipt,'submitted_at',frozen.submitted_at,
    'history',case when not reviewing then (select jsonb_agg(jsonb_build_object('version',v.version,'saved',v.saved_at)
      order by v.version desc) from (select version,saved_at from hw_private.submission_versions
        where team_id=t.id and round_key=stage order by version desc limit 30) v) end);
end;
$$;
create function public.project_portal(command jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select hw_private.project_portal(command) $$;
revoke all on function public.project_portal(jsonb),hw_private.project_portal(jsonb) from public,anon,authenticated;
grant execute on function public.project_portal(jsonb),hw_private.project_portal(jsonb) to authenticated;
