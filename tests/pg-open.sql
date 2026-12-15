update public.events set opens_at=now()-interval '1 day', closes_at=now()+interval '1 day',
  starts_at=now()+interval '2 days', ends_at=now()+interval '3 days',registration_enabled=true;
