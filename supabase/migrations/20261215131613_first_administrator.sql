-- A database owner reserves the initial account out of band. The site
-- cannot supply a target email, create a reservation or transfer ownership.
create table hw_private.initial_admin (
  event_id uuid primary key references public.events(id),
  email_hash bytea check (octet_length(email_hash)=32),
  claimed_at timestamptz,
  check ((email_hash is null) = (claimed_at is not null))
);
alter table hw_private.initial_admin enable row level security;
revoke all on hw_private.initial_admin from public,anon,authenticated;

create or replace function hw_private.can_enroll_staff() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.events e
    join auth.users u on u.id=auth.uid() and u.email_confirmed_at is not null
    where e.slug='hackwarts-2027' and (
      exists(select from public.event_roles r where r.event_id=e.id and r.user_id=u.id
        and r.role in ('super_admin','organizer','reviewer'))
      or (exists(select from hw_private.initial_admin i where i.event_id=e.id
            and i.email_hash=sha256(convert_to(lower(u.email),'UTF8')))
        and not exists(select from public.event_roles r where r.event_id=e.id and r.role='super_admin'))
    ));
$$;

create function hw_private.claim_initial_admin() returns void
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  ev uuid;
begin
  if actor is null or auth.jwt()->>'aal' is distinct from 'aal2' then return; end if;
  update hw_private.initial_admin i set claimed_at=now(),email_hash=null
    from public.events e, auth.users u
    where e.id=i.event_id and e.slug='hackwarts-2027' and u.id=actor
      and u.email_confirmed_at is not null
      and i.email_hash=sha256(convert_to(lower(u.email),'UTF8'))
      and not exists(select from public.event_roles r where r.event_id=e.id and r.role='super_admin')
    returning i.event_id into ev;
  if not found then return; end if;
  insert into public.event_roles(event_id,user_id,role) values(ev,actor,'super_admin');
  insert into public.audit_logs(event_id,actor_id,action,record_id)
    values(ev,actor,'staff.initial_admin',actor);
end;
$$;
revoke all on function hw_private.claim_initial_admin() from public,anon,authenticated;
grant execute on function hw_private.claim_initial_admin() to authenticated;

-- The first successful desk read consumes the reservation atomically.
create or replace function public.event_desk(command jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
  if command->>'action'='list' then perform hw_private.claim_initial_admin(); end if;
  return hw_private.event_desk(command);
end;
$$;
