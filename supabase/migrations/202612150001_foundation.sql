begin;
create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  registration_enabled boolean not null default false,
  check (opens_at < closes_at and closes_at <= starts_at and starts_at < ends_at)
);
create table public.profiles (
  id uuid primary key references auth.users(id),
  full_name text not null, college text not null, course text not null, study_year text not null
);
create table public.event_roles (
  event_id uuid references public.events(id),
  user_id uuid references auth.users(id),
  role text check (role in ('participant','volunteer','judge','reviewer','organizer','super_admin')),
  primary key (event_id,user_id,role)
);
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id),
  leader_id uuid not null references auth.users(id),
  name text not null,
  track text not null check (track in ('Innovate','Create','Automate','Beyond')),
  size smallint not null check (size between 3 and 5),
  unique(event_id,leader_id),
  unique(event_id,id),
  unique(event_id,id,leader_id)
);
create table public.team_members (
  event_id uuid not null, team_id uuid not null, user_id uuid references auth.users(id),
  primary key(event_id,user_id),
  foreign key(event_id,team_id) references public.teams(event_id,id)
);
create index team_members_team on public.team_members(team_id);
create table public.team_invitations (
  team_id uuid references public.teams(id),
  email text check (email=lower(btrim(email))),
  full_name text not null,
  created_at timestamptz not null default now(),
  primary key (team_id,email)
);
create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null, team_id uuid not null unique, leader_id uuid not null,
  reference text unique not null default ('HW-' || upper(replace(gen_random_uuid()::text,'-',''))),
  client_token uuid not null,
  payload_digest text not null,
  consent_version text not null,
  created_at timestamptz not null default now(),
  status text not null default 'submitted' check (status in
    ('submitted','under_review','shortlisted','waitlisted','not_selected','confirmed','cancelled')),
  unique(event_id,leader_id,client_token),
  foreign key(event_id,team_id,leader_id) references public.teams(event_id,id,leader_id)
);
create table public.audit_logs (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events(id),
  actor_id uuid references auth.users(id),
  action text not null, record_id uuid not null,
  created_at timestamptz not null default now()
);
create index audit_event_time on public.audit_logs(event_id,created_at);
create index registrations_event_status on public.registrations(event_id,status);
create index roles_user on public.event_roles(user_id);
create index memberships_user on public.team_members(user_id);

alter table public.events enable row level security;
alter table public.profiles enable row level security;
alter table public.event_roles enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_invitations enable row level security;
alter table public.registrations enable row level security;
alter table public.audit_logs enable row level security;

revoke all on public.events, public.profiles, public.event_roles, public.teams, public.team_members,
  public.team_invitations, public.registrations, public.audit_logs from public, anon, authenticated;
grant select (slug,title,opens_at,closes_at,starts_at,ends_at,registration_enabled) on public.events to anon,authenticated;
create policy public_schedule on public.events for select to anon,authenticated using (true);
grant select on public.profiles, public.team_members, public.teams to authenticated;
grant select (reference,status,created_at,team_id,leader_id) on public.registrations to authenticated;
grant select on public.event_roles to authenticated;
create policy own_profile on public.profiles for select to authenticated using (id=(select auth.uid()));
create policy own_membership on public.team_members for select to authenticated using (user_id=(select auth.uid()));
create policy own_team on public.teams for select to authenticated using
  (id in (select team_id from public.team_members where user_id=(select auth.uid())));
create policy own_receipt on public.registrations for select to authenticated using (leader_id=(select auth.uid()));
-- A privileged assignment is visible only after step-up authentication.
create policy own_roles on public.event_roles for select to authenticated using
  (user_id=(select auth.uid()) and (role='participant' or (select auth.jwt()->>'aal')='aal2'));

insert into public.events(slug,title,opens_at,closes_at,starts_at,ends_at)
values ('hackwarts-2027','Hackwarts','2026-12-18 00:00+05:30','2027-01-30 23:59+05:30',
  '2027-02-13 09:00+05:30','2027-02-14 09:00+05:30');
commit;
