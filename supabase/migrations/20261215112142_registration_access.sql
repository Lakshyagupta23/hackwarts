-- Support roster and account lookups without exposing any additional rows.
create index if not exists journal_author_idx on hw_private.journal(author);
create index if not exists audit_actor_idx on public.audit_logs(actor_id);
create index if not exists registrations_roster_idx on public.registrations(event_id,team_id,leader_id);
create index if not exists team_members_event_team_idx on public.team_members(event_id,team_id);
create index if not exists teams_leader_idx on public.teams(leader_id);

-- Return only a yes/no answer about the current account. A second factor
-- remains mandatory for any actual staff data or operation.
create function hw_private.can_enroll_staff() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.event_roles r
    join public.events e on r.event_id=e.id
    join auth.users u on r.user_id=u.id
    where e.slug='hackwarts-2027' and u.id=auth.uid() and u.email_confirmed_at is not null
      and r.role in ('super_admin','organizer','reviewer'));
$$;
create function public.can_enroll_staff() returns boolean
language sql stable security invoker set search_path='' as $$
  select hw_private.can_enroll_staff();
$$;
revoke all on function public.can_enroll_staff(),hw_private.can_enroll_staff() from public,anon,authenticated;
grant execute on function public.can_enroll_staff(),hw_private.can_enroll_staff() to authenticated;
