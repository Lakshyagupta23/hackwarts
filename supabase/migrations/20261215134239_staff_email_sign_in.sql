-- No caller-supplied email or metadata. Check the signed OTP session against
-- the current confirmed account. Each operation still checks its event role.
create function hw_private.staff_session() returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select from auth.users u
    where u.id=auth.uid() and u.email_confirmed_at is not null and u.email is not null
      and (auth.jwt()->>'aal'='aal2' or (
        auth.jwt()->>'aal'='aal1'
        and lower(auth.jwt()->>'email')=lower(u.email)
        and auth.jwt()->'amr' @> '[{"method":"otp"}]'::jsonb
      ))
  );
$$;
revoke all on function hw_private.staff_session() from public,anon,authenticated;
grant execute on function hw_private.staff_session() to authenticated;

alter policy own_roles on public.event_roles using (
  user_id=(select auth.uid()) and (role='participant' or (select hw_private.staff_session()))
);

-- Replace exactly the old assurance check. Abort on an unexpected definition
-- rather than overwriting changes to the role, roster or audit logic.
do $migration$
declare
  signature text;
  definition text;
  old_check constant text := 'auth.jwt()->>''aal'' is distinct from ''aal2''';
begin
  foreach signature in array array[
    'hw_private.claim_initial_admin()', 'hw_private.event_desk(jsonb)',
    'hw_private.roster_desk(jsonb)', 'hw_private.mail_support(jsonb)'
  ] loop
    definition := pg_get_functiondef(signature::regprocedure);
    if strpos(definition,old_check)=0 then
      raise exception 'Unexpected access check in %', signature;
    end if;
    execute replace(definition,old_check,'not hw_private.staff_session()');
  end loop;
end;
$migration$;

drop function public.can_enroll_staff();
drop function hw_private.can_enroll_staff();
