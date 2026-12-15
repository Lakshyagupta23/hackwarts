-- The worker has no general-purpose send endpoint. Only committed records
-- generate mail, and an invitation must still be valid at dispatch time.
create table hw_private.mail_control (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false,
  worker_url text check(worker_url ~ '^https://[a-z0-9]+[.]supabase[.]co/functions/v1/owl-post$'),
  ticket_hash bytea,
  ticket_until timestamptz
);
insert into hw_private.mail_control default values;

create table hw_private.email_jobs (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) not null,
  kind text not null check(kind in ('receipt','invitation','membership','test')),
  source_id uuid not null,
  recipient_hash bytea,
  created_at timestamptz not null default now(),
  due_at timestamptz not null default now(),
  state text not null default 'queued' check(state in
    ('queued','sending','sent','failed','bounced','uncertain','cancelled')),
  attempts int not null default 0,
  requeues int not null default 0,
  started_at timestamptz,
  outcome_at timestamptz,
  unique(kind,source_id)
);
create index email_due on hw_private.email_jobs(due_at) where state='queued';
create index email_recent on hw_private.email_jobs(started_at);
create index email_recipient on hw_private.email_jobs(recipient_hash,started_at);
alter table hw_private.email_jobs enable row level security;
alter table hw_private.mail_control enable row level security;
revoke all on hw_private.email_jobs,hw_private.mail_control from public,anon,authenticated;

create function hw_private.queue_mail() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  kind_name text;
  src uuid;
  recipient text;
  ev uuid;
begin
  if tg_table_name='registrations' then
    kind_name:='receipt'; src:=new.id; ev:=new.event_id;
    select lower(email) into recipient from auth.users where id=new.leader_id;
  elsif tg_table_name='team_invitations' then
    kind_name:='invitation'; src:=new.invite_id; recipient:=new.email;
    select event_id into ev from public.teams where id=new.team_id;
  else
    if exists(select from public.teams where id=new.team_id and leader_id=new.user_id) then
      return new;
    end if;
    kind_name:='membership'; src:=new.member_id; ev:=new.event_id;
    select lower(email) into recipient from auth.users where id=new.user_id;
  end if;
  insert into hw_private.email_jobs(event_id,kind,source_id,recipient_hash)
    values(ev,kind_name,src,sha256(convert_to(recipient,'UTF8')))
    on conflict(kind,source_id) do nothing;
  return new;
end;
$$;
revoke all on function hw_private.queue_mail() from public,anon,authenticated;
create trigger mail_receipt after insert on public.registrations
  for each row execute function hw_private.queue_mail();
create trigger mail_invitation after insert on public.team_invitations
  for each row execute function hw_private.queue_mail();
create trigger mail_membership after insert on public.team_members
  for each row execute function hw_private.queue_mail();

-- Authorize one scheduled request. The clear ticket never enters a log or URL.
create function hw_private.mail_ticket() returns uuid
language plpgsql security definer set search_path='' as $$
declare
  ticket uuid:=gen_random_uuid();
  live boolean;
begin
  select enabled into live from hw_private.mail_control for update;
  -- A crash after DATA may have delivered mail. Never automatically resend it.
  update hw_private.email_jobs set state='uncertain',outcome_at=now()
    where state='sending' and started_at < now()-interval '5 minutes';
  if not exists(select from hw_private.email_jobs where state='queued' and due_at<=now()
    and (kind='test' or live)) then return null; end if;
  update hw_private.mail_control set ticket_hash=sha256(uuid_send(ticket)),
    ticket_until=now()+interval '50 seconds';
  return ticket;
end;
$$;
revoke all on function hw_private.mail_ticket() from public,anon,authenticated;

create function public.mail_claim(ticket uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  live boolean;
  job hw_private.email_jobs%rowtype;
  recipient text;
  ref text;
  deliveries jsonb:='[]';
begin
  update hw_private.mail_control set ticket_hash=null,ticket_until=null
    where ticket_hash=sha256(uuid_send(ticket)) and ticket_until>clock_timestamp()
    returning enabled into live;
  if not found then raise exception 'invalid_ticket' using errcode='42501'; end if;
  for job in select * from hw_private.email_jobs where state='queued' and due_at<=now()
    and (kind='test' or live) order by due_at,id limit 12 for update skip locked loop
    exit when jsonb_array_length(deliveries)>=3 or
      (select count(*) from hw_private.email_jobs where started_at>now()-interval '24 hours')>=150;
    recipient:=null; ref:=null;
    if job.kind='receipt' then
      select lower(u.email),r.reference into recipient,ref from public.registrations r
        join auth.users u on u.id=r.leader_id
        where r.id=job.source_id and u.email_confirmed_at is not null and r.status<>'cancelled';
    elsif job.kind='invitation' then
      select i.email into recipient from public.team_invitations i
        join public.registrations r on r.team_id=i.team_id
        join public.events e on e.id=r.event_id
        where i.invite_id=job.source_id and r.status='submitted'
          and now()<least(i.expires_at,e.closes_at) and e.registration_enabled;
    elsif job.kind='membership' then
      select lower(u.email) into recipient from public.team_members m
        join auth.users u on u.id=m.user_id join public.registrations r on r.team_id=m.team_id
        where m.member_id=job.source_id and u.email_confirmed_at is not null and r.status<>'cancelled';
    end if;
    if job.created_at < now()-interval '24 hours' or (job.kind<>'test' and
      (recipient is null or sha256(convert_to(recipient,'UTF8')) is distinct from job.recipient_hash
       or exists(select from hw_private.email_jobs where recipient_hash=job.recipient_hash
         and state='bounced'))) then
      update hw_private.email_jobs set state='cancelled',outcome_at=now() where id=job.id;
      continue;
    end if;
    if job.kind='invitation' and (select count(*) from hw_private.email_jobs
      where recipient_hash=job.recipient_hash and id<>job.id
      and kind='invitation' and started_at>now()-interval '1 hour')>=3 then
      update hw_private.email_jobs set due_at=now()+interval '1 hour' where id=job.id;
      continue;
    end if;
    update hw_private.email_jobs set state='sending',attempts=attempts+1,started_at=now()
      where id=job.id;
    deliveries:=deliveries||jsonb_build_object('id',job.id,'kind',job.kind,'recipient',recipient,
      'reference',ref,'invite',case when job.kind='invitation' then job.source_id end);
  end loop;
  return deliveries;
end;
$$;

create function public.mail_finish(job_id uuid,outcome text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if outcome is null or outcome not in ('sent','failed','retry','bounced','uncertain') then
    raise exception 'invalid_outcome';
  end if;
  update hw_private.email_jobs set
    state=case when outcome='retry' then case when attempts>=4 then 'failed' else 'queued' end else outcome end,
    due_at=now()+make_interval(mins=>case attempts when 1 then 2 when 2 then 10 else 30 end),
    outcome_at=now()
    where id=job_id and state='sending';
end;
$$;
revoke all on function public.mail_claim(uuid), public.mail_finish(uuid,text) from public,anon,authenticated;
grant execute on function public.mail_claim(uuid), public.mail_finish(uuid,text) to service_role;

-- AAL2 organizers can inspect redacted failures and retry definitive failures.
-- Late delivery notifications can be recorded by matching the Message-ID.
create function hw_private.mail_support(command jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  ev uuid;
  actor uuid:=auth.uid();
  op text:=command->>'action';
  target uuid:=(command->>'id')::uuid;
begin
  select id into ev from public.events where slug='hackwarts-2027';
  if auth.jwt()->>'aal' is distinct from 'aal2' or not exists(select from public.event_roles
    where event_id=ev and user_id=actor and role in ('super_admin','organizer')) then
    raise exception 'forbidden' using errcode='42501';
  end if;
  if op='retry' then
    update hw_private.email_jobs set state='queued',due_at=now(),attempts=0,requeues=requeues+1
      where id=target and event_id=ev and state='failed' and kind<>'test'
        and created_at>now()-interval '24 hours' and requeues<2;
  elsif op='bounce' then
    update hw_private.email_jobs set state='bounced',outcome_at=now()
      where id=target and event_id=ev and state in ('sent','uncertain') and kind<>'test';
  elsif op is distinct from 'list' then
    raise exception 'invalid_action';
  end if;
  if op<>'list' then
    if not found then raise exception 'unavailable'; end if;
    insert into public.audit_logs(event_id,actor_id,action,record_id) values(ev,actor,'mail.'||op,target);
  end if;
  return coalesce((select jsonb_agg(f) from (select id,kind,state,attempts,outcome_at,
    (state='failed' and requeues<2 and created_at>now()-interval '24 hours') as retryable
    from hw_private.email_jobs where event_id=ev and state in ('failed','bounced','uncertain')
    and kind<>'test' order by outcome_at desc limit 100) f),'[]'::jsonb);
end;
$$;
create function public.mail_support(command jsonb) returns jsonb
language sql security invoker set search_path='' as $$
  select hw_private.mail_support(command);
$$;
revoke all on function hw_private.mail_support(jsonb),public.mail_support(jsonb) from public,anon,authenticated;
grant execute on function hw_private.mail_support(jsonb),public.mail_support(jsonb) to authenticated;

-- Local test databases do not install network extensions or run the scheduler.
-- Set the project-specific URL separately. No outbound calls on a fresh install.
create function hw_private.dispatch_mail() returns void
language plpgsql security definer set search_path='' as $$
declare
  endpoint text;
  token uuid;
begin
  select worker_url into endpoint from hw_private.mail_control;
  if endpoint is null then return; end if;
  token:=hw_private.mail_ticket();
  if token is not null then
    perform net.http_post(url=>endpoint,headers=>jsonb_build_object(
      'Content-Type','application/json','x-owl-ticket',token),body=>'{}'::jsonb,timeout_milliseconds=>50000);
  end if;
end;
$$;
revoke all on function hw_private.dispatch_mail() from public,anon,authenticated;
do $$
begin
  if (select count(*) from pg_available_extensions where name in ('pg_cron','pg_net'))=2 then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule('hackwarts-owl-post','* * * * *','select hw_private.dispatch_mail()');
  end if;
end;
$$;
