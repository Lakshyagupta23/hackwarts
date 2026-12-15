-- Super admins are the only staff role. Never silently promote or delete accounts.
alter table public.event_roles add constraint admin_only check (role in ('participant','super_admin'));
alter table public.events add column student_login boolean not null default false;
grant select(student_login) on public.events to anon,authenticated;
alter table public.registrations add column restore_status text;
create index audit_history_idx on public.audit_logs(event_id,id desc);
create table hw_private.admin_invites(
 id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id),
 address text not null, expires timestamptz not null default now()+interval '7 days',
 unique(event_id,address)
);
create table hw_private.login_config(singleton boolean primary key default true check(singleton), proof_hash bytea not null);
create table hw_private.campaigns(
 id uuid primary key, event_id uuid not null references public.events(id), audience text not null,
 subject text not null, body text not null, created timestamptz not null default now()
);
alter table hw_private.admin_invites enable row level security;
alter table hw_private.login_config enable row level security;
alter table hw_private.campaigns enable row level security;
revoke all on hw_private.admin_invites,hw_private.login_config,hw_private.campaigns from public,anon,authenticated;
alter table hw_private.email_jobs drop constraint email_jobs_kind_check,
 add check(kind in ('receipt','membership','invitation','test','announcement')),
 add column campaign uuid references hw_private.campaigns(id),
 add column recipient_id uuid references auth.users(id);
create index campaign_event_idx on hw_private.campaigns(event_id,created desc);
create index campaign_jobs_idx on hw_private.email_jobs(campaign);
create index campaign_user_idx on hw_private.email_jobs(recipient_id);

-- Only the server can ask about a single mailbox before public sign-in.
create schema hw_login;
create function hw_login.login_scope(proof text, address text) returns text
language plpgsql stable security definer set search_path='' as $$
declare ev public.events%rowtype;
begin
 if not exists(select from hw_private.login_config where proof_hash=sha256(convert_to(proof,'UTF8')))
   then raise exception 'forbidden' using errcode='42501'; end if;
 select * into strict ev from public.events where slug='hackwarts-2027';
 if ev.student_login then return 'public'; end if;
 if exists(select from hw_private.admin_invites i where i.event_id=ev.id and i.address=$2 and i.expires>now())
 then return 'invite'; end if;
 if exists(select from public.event_roles r join auth.users u on u.id=r.user_id where r.event_id=ev.id
    and r.role='super_admin' and lower(u.email)=address and u.email_confirmed_at is not null)
 or exists(select from hw_private.initial_admin i where i.event_id=ev.id and i.email_hash=sha256(convert_to(address,'UTF8')))
 then return 'admin'; end if;
 return 'none';
end;
$$;
create function public.login_scope(proof text,address text) returns text language sql security invoker set search_path='' as $$
 select hw_login.login_scope(proof,address);
$$;
revoke all on function public.login_scope(text,text),hw_login.login_scope(text,text) from public,authenticated;
grant usage on schema hw_login to anon;
grant execute on function public.login_scope(text,text),hw_login.login_scope(text,text) to anon;

create function hw_private.accept_admin_invite() returns void
language plpgsql security definer set search_path='' as $$
declare ev uuid; invitation uuid;
begin
 if not hw_private.staff_session() then return; end if;
 select id into ev from public.events where slug='hackwarts-2027';
 delete from hw_private.admin_invites i using auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null
   and i.address=lower(u.email) and i.event_id=ev and i.expires>now() returning i.id into invitation;
 if found then
   insert into public.event_roles values(ev,auth.uid(),'super_admin') on conflict do nothing;
   insert into public.audit_logs(event_id,actor_id,action,record_id) values(ev,auth.uid(),'admin.accepted',invitation);
 end if;
end;
$$;
revoke all on function hw_private.accept_admin_invite() from public,anon,authenticated;
grant execute on function hw_private.accept_admin_invite() to authenticated;
create or replace function public.event_desk(command jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if command->>'action'='list' then
   perform hw_private.claim_initial_admin();
   perform hw_private.accept_admin_invite();
 end if;
 return hw_private.event_desk(command);
end;
$$;

create function hw_private.audience(ev uuid, segment text) returns table(uid uuid,address text)
language sql stable security invoker set search_path='' as $$
 select u.id,lower(u.email) from public.team_members m join auth.users u on u.id=m.user_id
 join public.registrations r on m.team_id=r.team_id
 where r.event_id=ev and r.status<>'cancelled' and u.email_confirmed_at is not null
 and (segment='members' or (segment='leaders' and r.leader_id=m.user_id)
   or (segment='shortlisted' and r.status in ('shortlisted','confirmed')) or (segment='waitlisted' and r.status='waitlisted'))
 and not exists(select from hw_private.email_jobs j where j.recipient_hash=sha256(convert_to(lower(u.email),'UTF8')) and j.state='bounced');
$$;
revoke all on function hw_private.audience(uuid,text) from public,anon,authenticated;

create function hw_private.admin_tools(command jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 ev public.events%rowtype; actor uuid:=auth.uid(); op text:=command->>'action';
 why text:=btrim(command->>'reason'); target uuid:=(command->>'id')::uuid;
 addr text:=lower(btrim(command->>'email')); before_data jsonb; after_data jsonb;
 entry public.registrations%rowtype; person uuid; profile jsonb:=command->'profile';
 batch jsonb:=command->'rows'; reviewed jsonb; segment text:=command->>'audience';
 n integer; stamp text; subj text:=btrim(command->>'subject'); bodytext text:=btrim(command->>'message');
begin
 if not hw_private.staff_session() or not exists(select from public.event_roles a join public.events e on a.event_id=e.id
   where e.slug='hackwarts-2027' and a.user_id=actor and a.role='super_admin') then raise exception 'forbidden' using errcode='42501'; end if;
 -- Lock the event ahead of teams and registrations, including during a bulk change.
 if op in ('history','admins','campaigns','recipients','preview') then
   select * into strict ev from public.events where slug='hackwarts-2027' for share;
 else
   if why is null or length(why) not between 5 and 220 then raise exception 'invalid_reason' using errcode='22023'; end if;
   select * into strict ev from public.events where slug='hackwarts-2027' for update;
 end if;
 if not exists(select from public.event_roles where event_id=ev.id and user_id=actor and role='super_admin')
 then raise exception 'forbidden' using errcode='42501'; end if;
 if op='admins' then
   return jsonb_build_object('active',(select jsonb_agg(jsonb_build_object('id',u.id,'email',u.email,'self',u.id=actor) order by u.email)
     from public.event_roles r join auth.users u on r.user_id=u.id where r.event_id=ev.id and r.role='super_admin'),
     'pending',(select jsonb_agg(jsonb_build_object('id',i.id,'email',i.address,'expires',i.expires) order by i.address)
       from hw_private.admin_invites i where i.event_id=ev.id));
 elsif op='history' then
   return coalesce((select jsonb_agg(x) from (
    select l.id::text as cursor,l.action,l.reason,l.created_at,u.email as actor_email,
      coalesce(t.name,r.reference,l.record_id::text) as item,
      case when l.action='registration.status' then l.before_value end as previous,
      case when l.action='registration.status' then l.after_value end as status,
      l.after_value->>'summary' as summary
    from public.audit_logs l left join auth.users u on u.id=l.actor_id
    left join public.registrations r on r.id=l.record_id left join public.teams t on t.id=r.team_id
    where l.event_id=ev.id and l.id<coalesce((command->>'cursor')::bigint,9223372036854775807)
    order by l.id desc limit 40) x),'[]'::jsonb);
 elsif op='campaigns' then
   return coalesce((select jsonb_agg(x) from (select c.id,c.subject,c.created,c.audience,
     count(*) filter(where j.state='sent') as sent,count(*) filter(where j.state='queued') as queued,
     count(*) filter(where j.state in ('failed','uncertain','bounced')) as failed,
     count(*) filter(where j.state='cancelled') as cancelled,count(*) as total
     from hw_private.campaigns c join hw_private.email_jobs j on c.id=j.campaign
     where c.event_id=ev.id group by c.id order by c.created desc limit 30) x),'[]'::jsonb);
 elsif op='grant_admin' then
   if addr is null or length(addr)>254 or addr !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then raise exception 'invalid_email' using errcode='22023'; end if;
   if exists(select from public.event_roles r join auth.users u on u.id=r.user_id where r.event_id=ev.id
     and r.role='super_admin' and lower(u.email)=addr) then raise exception 'already_admin'; end if;
   insert into hw_private.admin_invites(event_id,address) values(ev.id,addr) returning id into target;
   after_data:=jsonb_build_object('summary',addr);
 elsif op='revoke_invite' then
   delete from hw_private.admin_invites where id=target and event_id=ev.id returning address into addr;
   if not found then raise exception 'conflict'; end if;
   after_data:=jsonb_build_object('summary',addr);
 elsif op='revoke_admin' then
   if target=actor or (select count(*) from public.event_roles where event_id=ev.id and role='super_admin')<2 then raise exception 'protected_admin'; end if;
   delete from public.event_roles where user_id=target and event_id=ev.id and role='super_admin';
   if not found then raise exception 'conflict'; end if;
   after_data:=jsonb_build_object('summary',(select email from auth.users where id=target));
 elsif op='resume' then
   if ev.registration_enabled or ev.closes_at<=clock_timestamp() then raise exception 'schedule_closed'; end if;
   update public.events set registration_enabled=true,student_login=true where id=ev.id;
   target:=ev.id;
 elsif op in ('cancel_entry','restore_entry') then
   select * into entry from public.registrations where id=target and event_id=ev.id for update;
   if not found or entry.status is distinct from command->>'previous' or (op='restore_entry')<>(entry.status='cancelled')
     then raise exception 'conflict'; end if;
   update public.registrations set restore_status=case when op='cancel_entry' then status end,
     status=case when op='cancel_entry' then 'cancelled' else coalesce(restore_status,'submitted') end
   where id=entry.id returning jsonb_build_object('summary',entry.status||' → '||status) into after_data;
 elsif op='correct' then
   select m.user_id into person from public.registrations r join public.team_members m on r.team_id=m.team_id
     join auth.users u on u.id=m.user_id where r.id=target and r.event_id=ev.id and lower(u.email)=addr;
   if person is null then raise exception 'conflict'; end if;
   select jsonb_build_object('name',p.full_name,'college',p.college,'phone',p.phone,'course',p.course,'year',p.study_year)
     into before_data from public.profiles p where p.id=person for update;
   if not found or before_data is distinct from command->'previous' then raise exception 'conflict'; end if;
   if profile is null or exists(select from unnest(array['name','college','course','phone','year']) k where
     jsonb_typeof(profile->k) is distinct from 'string' or length(btrim(profile->>k)) not between 1 and 180)
     or profile->>'year' not in ('1st Year','2nd Year','3rd Year','4th Year','Postgraduate') then raise exception 'invalid_profile' using errcode='22023'; end if;
   update public.profiles set full_name=btrim(profile->>'name'),college=btrim(profile->>'college'),course=btrim(profile->>'course'),
     study_year=profile->>'year',phone=hw_private.contact_number(profile) where id=person;
   after_data:=jsonb_build_object('summary',addr||' · '||(select string_agg(k,', ' order by k) from
     unnest(array['name','college','course','phone','year']) k where profile->k is distinct from before_data->k));
   before_data:=null;

 elsif op in ('preview','bulk') then
   if ev.registration_enabled and clock_timestamp()<ev.closes_at then raise exception 'pause_first'; end if;
   if jsonb_typeof(batch) is distinct from 'array' or jsonb_array_length(batch) not between 1 and 3000
     or (select count(distinct x->>'ref') from jsonb_array_elements(batch) x)<>jsonb_array_length(batch)
     then raise exception 'invalid_batch' using errcode='22023'; end if;
   perform 1 from public.registrations r join jsonb_to_recordset(batch) as x(ref text) on x.ref=r.reference
     where r.event_id=ev.id order by r.id for update of r;
   select jsonb_agg(jsonb_build_object('ref',x.ref,'team',t.name,'previous',x.previous,'status',x.status,
     'issue',case when r.id is null then 'Unknown reference'
       when r.status='cancelled' then 'Cancelled registration'
       when x.previous is distinct from r.status then 'Status changed since export'
       when x.status is null or x.status not in ('submitted','waitlisted','shortlisted','not_selected','confirmed') then 'Invalid status'
       when x.status=r.status then 'Unchanged status'
       when x.status in ('shortlisted','confirmed') and
        (select count(*) from public.team_members where team_id=r.team_id)<3 then 'Fewer than three joined students' end
     ) order by x.ref) into reviewed
   from jsonb_to_recordset(batch) x(ref text,previous text,status text)
     left join public.registrations r on r.reference=x.ref and r.event_id=ev.id left join public.teams t on t.id=r.team_id;
   if op='preview' then return reviewed; end if;
   if exists(select from jsonb_array_elements(reviewed) x where x->>'issue' is not null) then raise exception 'invalid_batch'; end if;
   with changes as (
    update public.registrations r set status=x.status from jsonb_to_recordset(batch) x(ref text,previous text,status text)
     where r.event_id=ev.id and r.reference=x.ref and r.status=x.previous returning r.id,r.status,x.previous
   ) insert into public.audit_logs(event_id,actor_id,action,record_id,reason,before_value,after_value)
     select ev.id,actor,'registration.status',id,why,to_jsonb(previous),to_jsonb(status) from changes;
   get diagnostics n=row_count;
   if n<>jsonb_array_length(batch) then raise exception 'conflict'; end if;
   after_data:=jsonb_build_object('summary',n||' decisions'); target:=ev.id;
 elsif op in ('recipients','announce') then
   if segment is null or segment not in ('members','leaders','shortlisted','waitlisted') then raise exception 'invalid_input' using errcode='22023'; end if;
   select count(*),md5(string_agg(uid::text||address,',' order by uid)) into n,stamp from hw_private.audience(ev.id,segment);
   if op='recipients' then return jsonb_build_object('count',n,'stamp',stamp); end if;
   if n=0 or stamp is distinct from command->>'stamp' then raise exception 'audience_changed'; end if;
   if subj is null or subj ~ '[[:cntrl:]]' or length(subj) not between 1 and 120 or bodytext is null or length(bodytext) not between 1 and 3000
     then raise exception 'invalid_input' using errcode='22023'; end if;
   insert into hw_private.campaigns(id,event_id,audience,subject,body) values(target,ev.id,segment,subj,bodytext);
   insert into hw_private.email_jobs(event_id,kind,source_id,recipient_hash,campaign,recipient_id)
     select ev.id,'announcement',gen_random_uuid(),sha256(convert_to(address,'UTF8')),target,uid from hw_private.audience(ev.id,segment);
   after_data:=jsonb_build_object('summary',n||' recipients · '||subj);
 elsif op='stop_mail' then
   update hw_private.email_jobs set state='cancelled',outcome_at=now() where event_id=ev.id and campaign=target and state='queued';
   get diagnostics n=row_count;
   if n=0 then raise exception 'conflict'; end if;
   after_data:=jsonb_build_object('summary',n||' queued emails cancelled');
 else raise exception 'invalid_input' using errcode='22023'; end if;
 insert into public.audit_logs(event_id,actor_id,action,record_id,reason,before_value,after_value)
 values(ev.id,actor,'admin.'||op,target,why,before_data,after_data);
 return jsonb_build_object('ok',true);
end;
$$;
create function public.admin_tools(command jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hw_private.admin_tools(command);
$$;
revoke all on function public.admin_tools(jsonb),hw_private.admin_tools(jsonb) from public,anon,authenticated;
grant execute on function public.admin_tools(jsonb),hw_private.admin_tools(jsonb) to authenticated;

create or replace function hw_private.mail_ticket() returns uuid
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
    and (kind in ('test','announcement') or live)) then return null; end if;
  update hw_private.mail_control set ticket_hash=sha256(uuid_send(ticket)),
    ticket_until=now()+interval '50 seconds';
  return ticket;
end;
$$;
revoke all on function hw_private.mail_ticket() from public,anon,authenticated;

create or replace function public.mail_claim(ticket uuid) returns jsonb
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
    and (kind in ('test','announcement') or live) order by due_at,id limit 12 for update skip locked loop
    exit when jsonb_array_length(deliveries)>=3 or
      (select count(*) from hw_private.email_jobs where started_at>now()-interval '24 hours')>=150;
    recipient:=null; ref:=null;
    if job.kind='announcement' then
      select a.address into recipient from hw_private.campaigns c
        cross join lateral hw_private.audience(c.event_id,c.audience) a
        where c.id=job.campaign and a.uid=job.recipient_id;
    elsif job.kind='receipt' then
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
    if job.created_at < now()-(case when job.kind='announcement' then interval '30 days' else interval '24 hours' end) or (job.kind<>'test' and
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
      'announcement',(select jsonb_build_object('subject',subject,'body',body) from hw_private.campaigns where id=job.campaign),
      'reference',ref,'invite',case when job.kind='invitation' then job.source_id end);
  end loop;
  return deliveries;
end;
$$;
