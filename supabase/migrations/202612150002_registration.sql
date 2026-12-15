begin;
-- The data API may call this directly. Validate all invariants here as well
-- as in the HTTP layer. Only an organizer can open the event in Postgres.
create function public.register_team(payload jsonb) returns jsonb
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
  for member in select value from jsonb_array_elements(payload->'members') loop
    if jsonb_typeof(member->'name') is distinct from 'string' or length(btrim(member->>'name')) not between 1 and 180
       or jsonb_typeof(member->'email') is distinct from 'string' or length(member->>'email')>254
       or member->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
       or lower(member->>'email')=any(email_list) then
      raise exception 'invalid_input' using errcode='22023';
    end if;
    email_list := array_append(email_list,lower(member->>'email'));
    insert into public.team_invitations(team_id,email,full_name)
      values(new_team,lower(member->>'email'),member->>'name');
  end loop;
  insert into public.registrations(event_id,team_id,leader_id,client_token,payload_digest,consent_version)
    values(ev.id,new_team,actor,retry_id,fingerprint,'registration-v1') returning * into entry;
  insert into public.audit_logs(event_id,actor_id,action,record_id)
    values(ev.id,actor,'registration.created',entry.id);
  return jsonb_build_object('reference',entry.reference,'replayed',false);
end;
$$;
revoke all on function public.register_team(jsonb) from public,anon,authenticated;
grant execute on function public.register_team(jsonb) to authenticated;
commit;
