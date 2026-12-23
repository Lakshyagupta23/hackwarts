-- Update only the original Hackwarts registration window. Keep the launch
-- controls, final-round times and any later organizer schedule edits intact.
update public.events
set opens_at = timestamptz '2027-02-04 00:00:00+05:30',
    closes_at = timestamptz '2027-02-08 23:59:00+05:30'
where slug = 'hackwarts-2027'
  and opens_at = timestamptz '2026-12-18 00:00:00+05:30'
  and closes_at = timestamptz '2027-01-30 23:59:00+05:30';
