# Hackwarts launch checklist

## Evidence from 15 December 2026

- The production event was paused, general sign-in and automatic participant mail were off, one super admin was active and there were no registrations or queued messages. The admin portal is at [hackwarts-cyan.vercel.app/admin](https://hackwarts-cyan.vercel.app/admin).
- The [Excel workflow](registration.md) exports all registrations across pages and filters. The complete workbook opens on Teams. The standalone student file opens on Students. Both were verified with an independent workbook reader. The browser rehearsal tested an edited workbook, manual decisions, cancellation, restoration, admin invitations and announcement preview.
- On Node 24, run `npm run typecheck` and `npm test`. The suite includes an empty export, a 3,003-student workbook and access checks before grant and after revocation. The main workflow also tests concurrent team acceptances in disposable PostgreSQL.
- Run `node --import tsx scripts/qa-registration.ts` from the repository root. The drill creates an isolated database with simulated identities and the registration migrations. It registers 1,000 three-person teams, retries 100 submissions, checks 3,000 distinct student emails and restores a snapshot into a new database. It compares the entire roster, checks queue counts and verifies that a student cannot export. No real emails are sent. This is a volume test with sequential writes. It does not establish peak hosted throughput or restore a Supabase backup.

## Before enabling public access

1. Confirm the opening on 4 February 2027 at 00:00 IST, closing on 8 February 2027 at 23:59 IST, tentative Round 1 results on 9 February and the 13–14 February event starting and ending at 09:00 IST. Confirm team size of 3–5, public support contact, consent copy, retention period and who will handle deletions and downloaded files.
2. In the dedicated Google account, rotate the two app passwords privately before opening. Update Supabase Auth SMTP and the Owl Post secret separately. Keep the private sender restriction on the deployed worker. Never commit passwords, inbox codes or student workbooks.
3. Confirm sender capacity for the expected peak. The drill used 1,000 leader accounts for 3,000 students and queued 1,000 receipts with no teammate mail. Owl Post allows 150 attempts per rolling day shared with announcements. Routine jobs expire after 24 hours. Sign-in codes use separate Auth limits and the same mailbox. Test higher-volume delivery before relying on automatic receipts during a rush.
4. Use a separate staging project and controlled inboxes to verify leader sign-in, registration, empty teammate inboxes, edits on another device, receipt delivery, logout and recovery. Confirm the workbook, bulk decision and refreshed Common Room agree. Check actual inbox arrival and failed delivery handling. Test the expected peak against staging with simulated email. Never use live student addresses for rehearsal.
5. Check that the hosted backup schedule and retention meet event needs. Restore a backup to an isolated target with outgoing mail and scheduled dispatch disabled. Verify row counts, references, membership, admin permissions and queue state. Treat downloaded workbooks as private snapshots. They cannot restore accounts or access rules.

## Opening and pausing

- Review the most recent deployment and run `node scripts/smoke.cjs https://hackwarts-cyan.vercel.app`. Verify that only designated admins can download contact data. Confirm the outbox has no unintended pending messages before enabling participant delivery.
- After approval, a super admin can enable the scheduled opening under **Registration and schedule**. This enables student email login immediately. Registration still follows the event dates. Automatic mail requires its own delivery switch. Check the first receipt, complete roster and workbook before promoting the public link.
- If registration or membership data looks wrong, pause registration immediately and keep the incident time and affected references. Pausing keeps student login available and does not halt announcements. Stop pending announcements separately. Follow the [mail runbook](owl-post.md) if dispatch must stop. Check the activity history and reconcile affected records before reopening.
