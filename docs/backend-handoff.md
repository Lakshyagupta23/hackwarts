# Hackwarts registration handoff

## Phase 0 infrastructure

The current scope is [registration and team management](registration.md), contact search, private Excel export and manual decisions. Keep project submissions off. Organizers use Drive for links and score entries separately.

The production source is `Lakshyagupta23/hackwarts` on `main`. GitHub Actions
tests the static bundle and uploads it to the existing Vercel project
`hackwarts` at https://hackwarts-cyan.vercel.app/. Keep one production
deployment path. The workflow has a repository and branch check that must
be updated if ownership changes again.

- Keep the deployment credential in the GitHub Actions secret `VERCEL_TOKEN`.
  To rotate it, update the secret, run the workflow on main, verify the
  published pages, then retire the previous dedicated token.
- Keep database credentials and privileged API keys in server environment
  settings, separate for staging and production. Treat everything in
  `js/` as public, including `js/config.js`. Use dummy values in examples.
- Run `node --test tests/package.cjs` to check the public file filters. They
  check file types and paths only. Review the contents of allowed files.

## API and database checkpoint, 15 December 2026

The production database is **Hackwart** in Ireland. The first three migrations (foundation, registration and team management) were installed through SQL Editor. Event operations, registration roster and registration access are now installed as well. Verification found no users or teams, registration paused and anonymous export denied.

**Do not replay the installed SQL against Hackwart.** The first three migrations have no ledger entries. The remote ledger records event_operations at `20261215111739`, registration_roster at `20261215111755` and registration_access at `20261215112202`. The local timestamps differ. Compare the installed definitions with the six corresponding files before reconciling versions and reviewing a CLI dry run. Never reset the hosted database. Staging and restore rehearsal remain open.

**Private setup** — The mail and first administrator migrations are installed (remote versions `20261215131252` and `20261215131751`). Owl Post v2 is deployed with an extra private sender check. Preserve this restriction in any redeployment. Participant mail, submissions and registration are disabled. The API accepts a pre-issued email code only for `HACKWARTS_SETUP_EMAIL` during setup. It cannot send a code in this mode. Keep that setting and the designated mailbox out of version control.

Use `/admin#verify` with the designated account and its emailed code. Enroll a personal authenticator and verify the second factor. The first successful authorized desk read consumes the private database reservation and audits the assignment. Check the role, remove the setup variable when normal sign-in is ready and redeploy. An account change later requires an explicit role transfer. A consumed reservation cannot restore removed access.

### Development and deployment

- Use Node 24. Run `npm ci --ignore-scripts`, `npm run typecheck` and `npm test`. Vitest builds a fresh embedded PostgreSQL database with mock Auth objects, tests access policies and transaction rollback, and intercepts outbound Auth requests. This does not verify email delivery.
- Use a private `.env.local` based on [the example](../.env.example). The API uses `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` with the user's access token when required. The production Vercel environment also supplies `HACKWARTS_ORIGIN` as the exact HTTPS origin without a trailing slash. Keep provider credentials out of browser config.
- `npm run dev` creates a local preview. Use a separate test project for authenticated testing. The production connection is for public reads only.
- `npm run stage -- dist/release-001 --hosted` creates the connected build in an empty destination. Run `node tests/hosted.cjs dist/release-001/public` with Chrome and Playwright for intercepted browser checks. Omitting `--hosted` builds the isolated preview used by older browser tests.
- The deployment workflow runs [production smoke checks](../scripts/smoke.cjs). Update the paused-event and email assertions when enabling those features. Keep the anonymous access checks.

### Current HTTP surface

| Endpoint | Contract |
| --- | --- |
| GET /api/health | Process liveness independent of Supabase |
| GET /api/ready | Checks the configured event is readable. Returns 503 when unavailable. |
| GET /api/event | Public schedule fields for hackwarts-2027 and an effective registration switch. Apply the time window separately. |
| GET /api/auth | Read the verified session email |
| POST /api/auth | Same-origin actions for email send/verify (gated), refresh, logout, staff TOTP enrollment and step-up |
| POST /api/registrations | Authenticated leader and existing form payload, with server and database checks |
| GET /api/receipt | Latest registration reference, status and timestamp for the verified leader |
| GET /api/team | Verified account's profile, invitation inbox and current roster. Only the leader can see outgoing addresses. |
| POST /api/operations | Authenticated room reads and version-checked journal saves. Staff-only review, export, schedule, notices and mail operations require step-up and the staff switch. |
| POST /api/submissions | Versioned team drafts, private PDFs, finalization, schedules and submitted snapshots. Requires the submission switch. Staff commands also require the staff switch and step-up. |
| POST /api/team | Accept, decline, edit profile, leave, edit team, invite, renew, cancel, remove or replace. Requires the configured origin, enabled registration and a verified account. |

### Team management

The Common Room Team panel uses the signed-in account when the public account controls are enabled. Share links manually via `dashboard.html#invite=<uuid>`. The link locates an invitation. Only the matching verified account can act on it. Renewal invalidates the previous link. No email is sent. See the [roadmap](../BACKEND_ROADMAP.md) for the provisional deadlines and organizer decisions.

Run `node tests/team.cjs dist/release-001/public` after staging for intercepted browser tests. The Actions workflow runs `tests/team-races.cjs` exclusively against a disposable PostgreSQL service. Before launch, repeat with controlled accounts in staging, including competing invitations and expired links.

Supabase reports [no direct policies](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) on audit logs and invitations by design. Keep those tables private. Review the existing [privileged registration function](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) before launch. The team endpoint uses a public invoker wrapper around a private function with explicit identity and membership checks.

### Before enabling accounts

The owner asked to keep email login off. Both server flags default off. Public builds also keep `AUTH_ENABLED: false` and `API_URL: null` in browser config. The database has an independent registration switch. Keep the database switch off even when testing UI changes. Direct database RPCs enforce the event switch, verified identity and server time.

1. Arrange a verified sender and custom SMTP. The dashboard currently locks template edits and shows a link template. In an isolated test environment configure six-digit codes for both new and returning users, provider rate limits, expiry and appropriate abuse protection. Test delivery to controlled inboxes before changing production.
2. Test the sign-in and recovery flow on two physical devices. The API uses Secure, HttpOnly cookies, validates writes against the exact site origin and verifies the user with Supabase. Check resend limits, code expiry, logout, shared-device account changes, session expiry and provider outages. Add protection for peak requests behind the shared server before opening sign-in.
3. For initial staff setup, verify the intended user's identity and completed MFA enrollment out of band. Only the database owner should insert the first event-scoped `super_admin` assignment, using the verified auth UUID and event UUID. Record the grant in the audit trail. A privileged role is visible only at assurance level `aal2`. No staff management API or MFA enrollment UI exists yet. Require the same checks in every future staff mutation.
4. Confirm the eligibility, capacity, invited-member verification, retention and consent rules. The schema enforces one active membership per event, including the leader. Invitation rows are pending only. The registration transaction stores a normalized payload digest, returns the original receipt for an identical retry and rejects changed data for a reused token.
5. Rehearse the complete launch checklist in the [roadmap](../BACKEND_ROADMAP.md). Confirm the application settings, demo copy and tests together. Pause the event in the database first if collection must stop.

## What runs today

`js/config.js` ships with `API_URL` set to `null`. The browser preview uses
sample details. Saving a team writes a roster to this browser, opens a demo
receipt and plays the delivery scene. The Common Room and QR pass are demos.
The journal is a local draft. None of these establishes admission or identity.

## First integration

The browser adapter is `js/entries.js`. The form sends one JSON POST when
an endpoint is configured and the schedule allows entries. The table describes
the existing client format. Changing the server format requires updating the
adapter and the simulated responses together.

| Field | Expected content |
| --- | --- |
| `clientToken` | Stable retry identifier for the current draft |
| `name`, `email`, `college`, `course`, `year` | Leader details as trimmed strings |
| `team`, `size`, `track` | Team name, size as a string and selected track name |
| `m2n`, `m2e` through `m5n`, `m5e` | Teammate names and email addresses up to the selected size |
| `consent` | Checked form value `on` |

Return a successful HTTP response with a nonempty JSON reference such as
`{"reference":"HW-TEST42"}`. The client waits up to 15 seconds. An error,
timeout or missing reference leaves the draft available for retry. Leaving
the form cancels the browser request, but the server may already have saved it.
Persist the token and registration together. An identical retry must return
the original reference. Changed input with the same retry token returns a conflict. Retrieve the existing receipt before editing.

## Before switching on live entries

1. Confirm event timing, eligibility, privacy copy, retention and organizer contact details.
2. Implement server-side validation, opening and closing times, duplicate handling,
   receipt storage and a confirmation channel.
3. Connect the Common Room to verified team data and implement recovery on a
   second device. Keep submission, shortlisting and admission as separate states.
4. Replace demo passes and journal storage with the approved participant flow.
   Verify that removing a browser demo cannot affect any real entry.
5. Run a staging rehearsal with sample details. Include delayed replies, duplicate
   retries, the deadline boundary, a lost connection and an unavailable receipt.
   Update the preview-specific copy and tests before changing production settings.

## Front-end checks

Run `node scripts/package.cjs <empty-directory>` and point both browser tests at
that directory. `node tests/browser.cjs <directory>` exercises Chrome and the
mocked registration responses. `node tests/engines.cjs <directory>` checks Firefox
and WebKit. Both use Playwright with intercepted requests.

The browser performance timeline contains fixed `hackwarts:` marks for the
ticket, film, form and pass. Only the most recent mark per name is kept.
These measurements stay in the current document. They contain no form values
and use no analytics endpoint.
