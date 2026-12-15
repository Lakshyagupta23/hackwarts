# Registration and organizer export

## Try the complete local flow

Start `npm run rehearse` with Node 24. This localhost-only server uses synthetic identities, an in-memory database and a simulated staff session. Use sample details only. Restart the server to start over. No SMTP service or hosted database is involved.

1. Open [New leader](http://127.0.0.1:8791/as/leader). Enter a sample phone and academic details. Invite `second@example.test` and `third@example.test`. Submit once and check the receipt in **My inbox**.
2. Switch to [Second](http://127.0.0.1:8791/as/second), then open **My inbox** and follow **Review invitation**. Accept with that student's own details. Repeat as [Third](http://127.0.0.1:8791/as/third). The inbox renders current queued messages locally. Direct account switching simulates already verified users.
3. In the [Common Room](http://127.0.0.1:8791/dashboard.html), open **Team** to check the roster and edit your own profile. The verified email identifies the account. A leader can change team name, track and size, manage invitations, and remove or replace members while registration is open.
4. On the [organizer desk](http://127.0.0.1:8791/admin), search by team, reference, name, email, phone or college. Use **View roster and contacts** to check the current record. **Download all registrations (.xlsx)** ignores filters and pagination. Enter an audit reason to download a fresh snapshot.
5. For a manual decision, wait for registration to close or pause it in the rehearsal. Select a status, review the team name and enter an audit reason. Publication is immediate in the team's Common Room after refresh. It sends no email. A minimum of three joined students is required to shortlist or confirm a team. No judging scores are stored.

## What the workbook contains

- **Teams** has one row per registration, with the reference, track, selection, timestamp in IST, expected size, counts, roster completion, registration consent version, leader and up to four teammates. Joined students appear before pending invitations. Positions are for display. Use the registration reference and email when comparing exports.
- **Students** has one row per joined student with team, reference, track, status, position, name, email, phone, college, course, study year and team registration time. Phone numbers are text to preserve the country prefix and leading zeros.
- **Invitations** lists current invitations and their expiry in IST. A pending invitation only supplies a name and email. Invitees enter their own details when joining. Cancelled or accepted invitations leave this list.

The database is the source of truth. Download again to include corrections. Excel files are independent copies. Keep them in restricted storage and remove them according to the event retention policy. Do not distribute the contact workbook to judges. Keep scoring and project links separate.

## Release checks

- The [hosted migration ledger](backend-handoff.md) includes operations, roster and access. Keep submissions off. The browser reads the schedule from `/api/event`. The database registration switch remains off until email verification is working.
- Review the contact notice and data retention period. Confirm the schedule, server flags and browser configuration agree. Require a verified account and second factor for administrators. Verify that non-admin roles cannot read the directory or download a workbook even via direct RPC.
- Follow [Owl Post setup](owl-post.md) for Supabase Auth and the mail worker. Test with controlled inboxes after the sender is ready. Verify the six-digit sign-in code, invitation links, receipt, membership confirmation, expiry and logout on a second device. Local rehearsals do not prove delivery.
- Perform `npm run typecheck`, `npm test` and the GitHub Actions browser and concurrency jobs. For a local browser run use Playwright and Chrome. Run `node tests/registration-flow.cjs` once against a fresh rehearsal. It pauses only that test instance. For the optional legacy project tests use the separate configuration in [submissions.md](submissions.md).
- After Gmail is ready, enable `HACKWARTS_EMAIL_AUTH` and redeploy with matching smoke checks. Verify the designated organizer's identity and confirmed Auth user ID before assigning `super_admin` for `hackwarts-2027`. Use **[Organizer desk](https://hackwarts-cyan.vercel.app/admin)** to enroll and verify an authenticator. Keep keys private. Check that private downloads are uncached and complete at projected capacity in staging.
- Only after release checks pass, turn on `events.registration_enabled` for `hackwarts-2027` and update the paused assertion in `scripts/smoke.cjs`. The database still enforces opening and closing times. To pause, turn that same event flag off.
