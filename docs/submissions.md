# Project submissions · Phase 8

## Try it locally

Run `npm run rehearse` with Node 24. The rehearsal uses synthetic accounts, an embedded database and temporary files held in memory. Restart it for a fresh team. Use sample data only. No email is sent.

1. Open the [Common Room](http://127.0.0.1:8791/dashboard.html). In **Journal**, choose **Project submissions**. The rehearsal signs you in as the leader of Midnight Makers. Round 1 is open. The campus final is closed.
2. Copy notes or start fresh. Change the title, wait for a saved version, then edit again. Restore a previous version using **Version history**. Restoring adds a version. Two tabs can be used to test stale saves. Export your edits before reloading after a conflict. The JSON export contains text fields only.
3. Add the project title, problem, solution, originality, stack, HTTPS repository and either an HTTPS presentation link or a PDF up to 2 MiB. Prototype and demo URLs are optional. These requirements and the confirmed-team restriction for finals are provisional.
4. Only the leader can submit. Check the team, round and version in the confirmation. The resulting receipt identifies a locked snapshot. The other round stays independent. A saved URL points to external content that can still change. Only the URL and any uploaded PDF are preserved here.
5. Open the [organizer desk](http://127.0.0.1:8791/admin). Find Midnight Makers, then open **Round 1** to compare receipts and download the PDF. **Project submission deadlines** shows counts and lets the synthetic administrator change one round at a time in IST. The rehearsal uses a different synthetic identity for staff operations.

## Before live use

- Get approval for eligibility, fields, file policy, retention and both pairs of dates. No real submission windows are seeded. Confirm the institution's file scanning process. Current checks cover type, size, PDF header and trailer. They do not parse the document or scan for malware.
- In isolated staging, apply the pending migrations in filename order through `20261215073624_project_submissions.sql`. Verify the private `hackwarts-decks` bucket and check that broader Storage policies do not grant public access. Deploy `supabase/functions/project-files` with user JWT verification and built-in Supabase credentials. Keep privileged keys out of the website and Vercel.
- Enable `HACKWARTS_SUBMISSIONS=on` in staging for both the file worker and Vercel. The UI uses `HW_CONFIG.SUBMISSIONS` alongside the existing authenticated Common Room settings. The staff UI needs the staff flag and two-factor verification. The database enforces authorization and windows separately. Turning off a web flag alone does not close an open database window.
- Test with separate leader, teammate, outsider, assigned and unassigned reviewer accounts. A super admin can inspect any submitted version. A reviewer or organizer also needs a matching entry in `hw_private.submission_readers` for the team and round. Assignment management belongs to Phase 9. Draft history is team-only. The selector shows the latest 30 saves.
- Each round allows 10 distinct PDFs per team. Re-select the same file after interruption. Matching bytes reuse the reservation. Test failed transfers, duplicates, expired links and direct access denial on real staging Storage. Download URLs expire after 60 seconds. Treat them as private.
- Each successful upload triggers cleanup of up to 20 abandoned objects older than 24 hours. Files linked to any saved version are retained. Check the cleanup backlog after closing uploads, when there may be no further traffic. Archive or purge only under an approved retention policy.
- Run `npm run typecheck`, `npm test`, the disposable PostgreSQL concurrency job and `node tests/rehearsal.cjs` against a fresh rehearsal. Check the worker with `deno check --no-lock --node-modules-dir=none supabase/functions/project-files/index.ts`. The current production smoke test expects submissions to be disabled. Update that expectation as part of a separately approved launch.
