# Registration and super admin guide

## Try the complete local flow

Start `npm run rehearse` with Node 24. This localhost-only server uses synthetic identities, an in-memory database and a simulated staff session. Use sample details only. Restart the server to start over. No SMTP service or hosted database is involved.

1. Open [New leader](http://127.0.0.1:8791/as/leader). Enter the leader’s details and add `second@example.test` and `third@example.test` with sample names, phones, colleges, courses and years. Submit once and check the receipt in **My inbox**.
2. The team is complete on submission. Only the leader signs in and receives registration mail. Check that the simulated [second](http://127.0.0.1:8791/as/second) and [third](http://127.0.0.1:8791/as/third) inboxes are empty, then return as the leader. No student can appear on two rosters under the same email.
3. In the [Common Room](http://127.0.0.1:8791/dashboard.html), open **Team** to check and correct the roster. The leader can edit their profile, team name, track and teammates while the submitted entry is editable. Adding or removing a teammate adjusts the size within 3–5 students. To replace someone on a three-person team, edit that member’s details with the new student’s permission.
4. Under **Excel downloads** in the [admin portal](http://127.0.0.1:8791/admin), choose **Download teams (.xlsx)** for grouped rosters, **Download all students (.xlsx)** for a sortable student directory or **Complete workbook (.xlsx)** for all three sheets. Enter the purpose in the audit log and select **Download**. Each export spans all pages regardless of filters. With no registrations the workbook has column headers only.
5. For a manual decision, wait for registration to close or pause it in the rehearsal. Select a status, review the team name and enter an audit reason. Publication is immediate in the team's Common Room after refresh. It sends no email. A minimum of three registered students is required to shortlist or confirm a team. No judging scores are stored.

## Admin workflow

Use **Admin** in the footer or open [the admin portal](https://hackwarts-cyan.vercel.app/admin). Sign in with your own approved email and a fresh code. Only a super admin can see registrations and change settings. Use **Super administrators** to invite a colleague by exact email. Share the portal URL privately. They have seven days to verify at that address. Revoke expired invitations before trying again. To transfer responsibility, confirm the new admin has signed in before they remove your access. Self-removal is blocked.

Open a roster to correct a registered student's name, phone, college, course or year. The verified email stays fixed. Cancellation retains the team and excludes it from announcements. Restoration returns the previous status. Record the reason for each change and check **Administrator activity** for recent actions.

### Shortlist from Excel

1. Pause registration or wait until the deadline. Download a fresh Teams or Complete workbook .xlsx and keep the original in private storage.
2. Edit only **Selection status** in **Teams**. Choose Submitted, Waitlisted, Shortlisted, Not selected or Confirmed. Keep each reference with its team and preserve **Original status**. Save in .xlsx format. Each file supports up to 3,000 teams and 12 MB.
3. Open **Shortlist from Excel** and preview. The browser reads the workbook locally and submits only changed references and decisions with their original statuses. Fix duplicate references, stale results, cancelled teams or incomplete rosters before publishing. If another admin edited a status, download again.
4. Verify each change and confirm with a reason. The entire batch succeeds or fails together. The Common Room shows the new results on refresh. Use **Bulk announcements** separately to send email.

## What the workbook contains

- **Teams** shows one block per team, numbered in registration order. The team number spans the rows of all registered students. The lead appears first. Phone, email, role, college, course and year are on the same row as each name. Each team has one shared Selection status in column K. Keep grouped rows together. The registration reference identifies the entry across downloads.
- **Students** has one row per registered student with team, reference, track, status, role, name, email, phone, college, course, study year and team registration time. Phone numbers are text to preserve the country prefix and leading zeros.
- **Leaders** lists one contact per team, with phone, verified email and team reference.

The database is the source of truth. Download again to include corrections. Excel files are independent copies. Keep them in restricted storage and remove them according to the event retention policy. Do not distribute the contact workbook to judges. Keep scoring and project links separate.

## Release checks

- The [hosted migration ledger](backend-handoff.md) includes operations, roster and access. Keep submissions off. The browser reads the schedule from `/api/event`. The database registration switch remains off until email verification is working.
- Review the contact notice and data retention period. Confirm the schedule, server flags and browser configuration agree. Require a verified email sign-in and an administrator role. Verify that non-admin roles cannot read the directory or download a workbook even via direct RPC.
- Follow [Owl Post setup](owl-post.md) for Supabase Auth and the mail worker. Test with controlled inboxes after the sender is ready. Verify the sign-in code, leader receipt, empty teammate inboxes, expiry and logout on a second device. Local rehearsals do not prove delivery.
- Perform `npm run typecheck`, `npm test` and the GitHub Actions browser and concurrency jobs. For a local browser run use Playwright and Chrome. Run `node tests/registration-flow.cjs` once against a fresh rehearsal. It pauses only that test instance. For the optional legacy project tests use the separate configuration in [submissions.md](submissions.md).
- Complete the first administrator setup in [the handoff](backend-handoff.md) before opening sign-in. Confirm email sign-in and private downloads in staging. Use **Registration and schedule** when ready. Enabling scheduled opening or reopening enables student sign-in immediately and gates registration by the database dates. Pausing later keeps sign-in available for existing students. Automatic receipts have a separate delivery switch.
