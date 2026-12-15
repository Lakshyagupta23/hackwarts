-- Disposable integration databases only. No credentials or hosted data.
create role anon;
create role service_role;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql as $$select current_setting('app.uid',true)::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select current_setting('app.jwt',true)::jsonb$$;
grant usage on schema auth to anon,authenticated;
