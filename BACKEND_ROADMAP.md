# Hackwarts backend roadmap and session handoff

**Last reviewed 15 December 2026 · API and database connected · Public sign-in and registration off**

Hackwarts is a 24-hour student hackathon run by HackSphere at IPEC, Ghaziabad. Keep the existing website and build the backend incrementally. This file is the shared progress record for the organizer, Codex, Antigravity and other contributors. It is safe to read without the original chat.

## Resume here

| Checkpoint | State at last review |
| --- | --- |
| Repository | [Lakshyagupta23/hackwarts](https://github.com/Lakshyagupta23/hackwarts), public, production branch `main` |
| Phase 0 baseline | [1518e34](https://github.com/Lakshyagupta23/hackwarts/commit/1518e3408079d78a8f35c8689ede63a74bddb01c) · [successful Phase 0 deployment](https://github.com/Lakshyagupta23/hackwarts/actions/runs/49473543492) |
| Production | [hackwarts-cyan.vercel.app](https://hackwarts-cyan.vercel.app/) · Vercel project `hackwarts` · GitHub Actions deploys the tested bundle |
| Running today | The connected production bundle uses the live schedule and verified sessions. The rehearsal is local only. |
| Backend | Hackwart in Ireland has the foundation, registration, team, event operations, roster, staff enrollment and super admin tooling migrations. See [deployment notes](docs/backend-handoff.md) before applying SQL. |
| Open work | Gmail SMTP configured. Owl Post accepted one controlled test. Participant mail, general sign-in and registration remain off. The first administrator is reserved privately, pending the first verified email sign-in at `/admin`. |
| Local rehearsal | Run `npm run rehearse` for the [desk, Common Room and email gallery](docs/owl-post.md) and [project submissions](docs/submissions.md). Everything runs on disposable fixtures. |
| Current scope | Registration, team information and edits, email, the [super admin portal and Excel workflow](docs/registration.md) and release testing. Organizers handle judging and scores in Word or Excel and receive project links through Drive. Keep project submissions disabled. |
| Next task | Complete the [private administrator setup](docs/backend-handoff.md), confirm receipt, rotate both App Passwords, then run the [release checks](docs/registration.md) before public sign-in. |

### Paste this into a new assistant

> Read BACKEND_ROADMAP.md and docs/backend-handoff.md in this repository. Check the working tree, recent commits and latest GitHub Actions result before editing. Find the first unfinished task and continue from the last verified checkpoint. Preserve any uncommitted work. Implement and test one small deliverable at a time. Keep live registration disabled while building. Update the checklist and session log with evidence, blockers and the exact next task before each handoff. Never put credentials or participant records in chat, commits or logs.

### First five minutes after a handoff

Run from the project root. The GitHub CLI checks require an authenticated account.

```sh
git status -sb
git remote -v
git log -5 --oneline
git diff --stat
git diff --cached --stat
git fetch origin main
git rev-list --left-right --count HEAD...origin/main
gh run list --repo Lakshyagupta23/hackwarts --branch main --limit 3
```

1. Check both staged and unstaged changes and any untracked files. If a session stopped abruptly, inspect what it produced before repeating work. Preserve local edits and reconcile remote changes without force pushing.
2. Check the latest deployment against the **commit SHA**. A green run on an earlier commit does not verify a later change. A local change is only available on that machine until committed and pushed.
3. For database work, compare applied migrations with the checked-in migration history in the intended environment before running anything. Check for partially completed provider setup before creating duplicate resources.
4. Keep one assistant actively editing the checkout at a time. Update this file after each verified task so a quota interruption costs at most the current task.

## Decisions and constraints

- Keep HTML, CSS, vanilla JavaScript, the visual theme, sound preferences, first-visit intro, footer replay, mobile layouts and reduced-motion behavior. Preserve in-room overlays and the existing registration animation. Avoid gamification, house competitions and previously removed gimmicks.
- Target stack for new work is Node.js, TypeScript, Vercel Functions, Supabase PostgreSQL, Auth and Storage, Zod, Resend, Vitest and the existing Playwright suites. Evaluate Turnstile for abuse prevention and Sentry for redacted monitoring. These are planned integrations.
- The owner wants tested changes pushed to GitHub with automatic deployment. A push to `main` is a production release. Ship unfinished backend work behind disabled settings or in isolated staging. Keep one production deployment path.
- Preserve existing collaborator access, branch permissions and repository visibility unless the owner changes that decision. The existing Vercel deployment token was retained during the transfer.
- This is a public repository. Keep all credentials, real student records, exports and database dumps out of it. Use synthetic fixtures, ignored local configuration and provider-managed secrets. Keep privileged database keys out of browser code, screenshots and test logs.
- Keep development, staging and production data separate. Use test recipients in development. Confirm any paid services, production data changes or real email campaigns with the organizer before proceeding.

### Event rules from the current frontend

| Detail | Baseline from [js/config.js](js/config.js) |
| --- | --- |
| Registration window | 18 Dec 2026 00:00 to 30 Jan 2027 23:59 IST. The close instant is excluded. |
| Round 1 results | 7 Feb 2027. The submission deadline is still to be set. |
| Campus final | 13 Feb 2027 09:00 to 14 Feb 2027 09:00 IST at IPEC, Ghaziabad |
| Eligibility and size | College students, free registration, 3–5 members including the leader |
| Tracks | Innovate, Create, Automate, Beyond |
| Expected scale | 2,000–3,000 students. Confirm the actual seat limit separately. |
| Pending | Judging and winner times, eligibility checks, invitation expiry, edit deadlines, selection rules and retention period |

Use `Asia/Kolkata` for display and unambiguous timestamps in storage. Recheck dates with the organizer at launch. The displayed opening date must never enable live collection by itself.

## Code map and current contract

| Read first | Why |
| --- | --- |
| [Backend handoff](docs/backend-handoff.md) | Existing request fields, responses, receipt semantics and static deployment notes |
| [Registration](register.html), [main.js](js/main.js), [entries.js](js/entries.js) | Form steps, per-tab drafts, retry token, POST adapter, demo teams and receipt state |
| [Event page](event.html), [magic.js](js/magic.js) | Receipt and one-time Goblet sequence |
| [Common Room](dashboard.html), [room.js](js/room.js), [pass.js](js/pass.js) | Team, notices, journal and sample pass rendering |
| [Navigation](js/navigation.js), [sound](js/sound.js), [intro](js/nightfall.js) | Page swaps, audio continuity and first-visit behavior |
| [Privacy](privacy.html), [configuration](js/config.js) | Demo copy, event settings and the `API_URL: null` switch |
| [Packager](scripts/package.cjs), [workflow](.github/workflows/deploy.yml), [Vercel settings](vercel.json) | The current job uses scripts/stage.cjs to package the frontend under public/ with separate api/ and server/ source. |

The current client sends `clientToken`, leader fields `name`, `email`, `college`, `course`, `year`, team fields `team`, `size` (string), `track`, member pairs `m2n` / `m2e` through `m5n` / `m5e` as needed, and `consent` with value `on`. Success requires a nonempty JSON reference such as `{"reference":"HW-TEST42"}`. The adapter times out after 15 seconds. Navigation can cancel a pending request after the server has saved it. The reference is a receipt identifier and grants no access by itself.

## Roadmap at a glance

| Phase | Deliverable | Status |
| --- | --- | --- |
| 0 | Ownership and deployment safeguards | Verified |
| 1 | API foundation, staging, database and migrations | Connected, hosted recovery rehearsal pending |
| 2 | Accounts, email verification and protected sessions | Implemented behind a flag, email deferred |
| 3 | Durable registration and receipts | Implemented behind flags, launch review pending |
| 4 | Invitations and team membership | Implemented behind account and registration controls. Hosted participant rehearsal pending. |
| 5 | Transactional email delivery | Offline queue, worker and templates tested. Gmail and hosted delivery pending. |
| 6 | Organizer console and registration launch review | Local review, search, export, notices, schedule and pause implemented. Launch pending. |
| 7 | Connected Common Room | Local team journal, notices and version conflicts tested. Real device and session checks pending. |
| 8 | Round 1 and final submissions | Planned |
| 9 | Judging, shortlisting and controlled results | Planned |
| 10 | Individual passes and campus check-in | Planned |
| 11 | Results and certificates | Planned |
| 12 | Reliability, recovery and event rehearsal | Planned |

The APIs and tables below are proposed implementation targets. Record changes to the plan here as they are made. Mark a task complete only when its checks have passed.

## Phase 0 — Ownership and infrastructure

- [x] Verify GitHub admin access, update the local remote and workflow owner, and verify the Vercel team owner and production alias.
- [x] Preserve current access settings. Keep GitHub Actions as the single production publisher.
- [x] Ignore local credentials and service state, restrict public file packaging and add [the package test](tests/package.cjs).
- [x] Compare all 157 baseline output files and run the Chrome, Firefox, WebKit and live-page checks.

**Evidence** — See the Phase 0 run above. The production application remained in demo mode.

## Phase 1 — Foundation and database

- [x] **1.1** Inspect Node and package manager versions, existing manifests and the workflow. Add a root `package.json`, lockfile, strict `tsconfig.json`, server-only `api/` and `server/` directories as needed. Add repeatable typecheck and test scripts. Preserve the static local preview.
- [x] **1.2** Implement `GET /api/health` returning a minimal status, no credentials or internal configuration. Test success and unsupported methods locally. Keep database readiness separate so a provider outage is distinguishable from an API deployment failure.
- [x] **1.3** Build a staging deployment containing the static output, server functions and dependencies. Verify that function source files cannot be fetched as static assets. Keep existing asset hashing, media paths, browser checks and production page comparisons. Add an API smoke test to CI.
- [ ] **1.4** Confirm the organizer's Supabase workspace, region and budget. Provision or reuse isolated development/staging and production environments. Document variable names in `.env.example` using placeholders only. Keep privileged secrets in server settings.
- [x] **1.5** Add versioned SQL under `supabase/migrations/`. Start with events, profiles, roles, teams, members, registrations and audit records. Define ownership, foreign keys, unique constraints, indexes and row-level access policies. Add later feature tables with their phases.
- [ ] **1.6** Seed a synthetic event and test users locally. Implement a server database readiness check and `GET /api/event` with only approved public fields. Verify the database can be rebuilt from migrations and rehearse recovery in staging.

**Exit check** — A fresh checkout can install from the lockfile, typecheck, run tests and build. Staging serves both pages and the API. Anonymous clients cannot read private tables. Live registration still uses the demo adapter.

### Proposed data model

| Records | Relationships and constraints |
| --- | --- |
| `events`, `profiles`, `event_roles` | Profiles map to auth identities. Roles are scoped to an event and granted by authorized staff. |
| `teams`, `team_members`, `team_invitations` | One leader per team. Keep pending invitations separate from accepted membership. |
| `registrations`, `audit_logs` | Event, team, reference, retry key, consent version, status and timestamps. Record sensitive changes with actor and reason. |
| `email_jobs`, `announcements` | Deduplicate delivery jobs. Scope notices by event, audience and publication time. |
| `submissions`, `submission_versions` | One submitted state per team and round, with revision history and private attachment references. |
| `judges`, `judge_assignments`, `evaluations` | Explicit assignments, rubric versions and one evaluation per assigned judge and submission. |
| `passes`, `attendance`, `certificates` | Individual issuance, revocation, unique attendance per event and participant, separately verifiable certificates. |

**Checkpoint** — Existing production project connected, local PGlite rebuild and RLS tests passed. The Vercel preview returned the page and health JSON, including JSON instead of source for the .ts alias. Staging used no production secrets. The temporary CLI preview credential was removed.

## Phase 2 — Authentication and accounts

- [ ] Configure Supabase Auth email codes and a test mail transport. Arrange a verified sending domain and production SMTP early because real login depends on email delivery.
- [ ] Build Owl Post sign-in, verification, resend cooldown, expiry, logout and access recovery on another device. Treat Google sign-in as optional.
- [ ] Verify identity on the server for every private operation. Protect session cookies, handle expiry and protect cookie-based writes against cross-site requests. Limit repeated login attempts and redact sensitive data.
- [x] Limit roles to participant and super admin. Require a verified staff session and a private initial grant. Other admins can be invited and removed in the portal.

**Exit check** — A test student signs in on two devices. Invalid, reused and expired codes fail. Logout ends access. Students cannot grant themselves privileges or read another team's records.

**Checkpoint** — Owl Post UI, verification, refresh, logout, session checks and role visibility tested with simulated responses. Staff sign-in uses email codes. Real device testing and production abuse controls remain open.

## Phase 3 — Real registration and receipts

The local flow includes a verified leader address and a required contact number. Use the sample accounts for a complete registration rehearsal. Hosted authentication and real delivery still need staging verification.

- [ ] Implement `POST /api/registrations` with the existing payload. Match the verified leader to the session. Validate consent, team size, unique member emails, track, eligibility, opening window, pause switch and any approved capacity on the server.
- [x] Save the team, pending invitations, entry and retry identity atomically. Scope the retry token to the event and verified leader. Identical retries return the same reference. For changed input with a reused token, return a conflict and offer recovery of the original receipt.
- [ ] Return 201 on creation, 200 on identical replay, 409 on conflict, 422 on invalid input, 429 for rate limits and 503 for temporary outages. Provide useful field errors without leaking another applicant's details.
- [ ] Implement authenticated `GET /api/receipt` and basic cross-device status recovery. Play sealing and Goblet delivery once after durable success. Refresh restores the receipt without repeating the animation.
- [ ] Preserve drafts on uncertain responses. Keep demo and real data separate. Update privacy text, confirmation copy and tests for both modes before activation.

**Exit check** — Simulate simultaneous submissions, timeout after commit, a missing reference, storage failure, email outage and exact deadline boundaries. One accepted request produces one entry, one receipt and no admission claim.

**Checkpoint** — Registration and owner receipt endpoints implemented. SQL replay, rollback, identity checks, closed event and role isolation tested locally. Confirm actual eligibility and capacity rules, simultaneous requests, cross-device recovery, consent and privacy before going live.

## Phase 4 — Team management

- [x] Locally tested phone and academic profile edits plus team size changes within 3–5 seats. Shrinking below the joined members and active invitations is rejected atomically.

- [x] Leaders can create, copy, renew and cancel invitations, replace or remove members and edit the team name and track. Members can accept or decline invitations, edit their profile and leave. Phase 5 covers email delivery.
- [x] Require the invited verified address. Rotate single-use links on renewal. Pending invitations do not block joining another team.
- [x] Enforce team capacity and one accepted membership per student per event in the same transaction. Separate pending invitations from confirmed members in the Common Room.
- [ ] Confirm defaults with organizers before launch. Links expire after seven days or at registration close, whichever comes first. Only submitted applications in the open window allow edits. Incomplete teams keep their status and need all declared places filled. Leader changes and full withdrawals require organizer help.

**Exit check** — Test two competing invitations, simultaneous last-seat acceptances, wrong accounts, expired invitations and late edits. Membership and application status stay consistent.

## Phase 5 — Transactional emails

- [ ] Configure the dedicated Gmail account for controlled sign-in and delivery tests. Check [Owl Post setup](docs/owl-post.md) before any deployment. Confirm production sender and rate limits before launch.
- [x] Prepare HTML and plain text for receipts, invitations, membership confirmation, submission reminders, decisions, passes, event reminders and certificates. Only the first three have business triggers.
- [x] Test transactional queueing, deduplication, retries, suppression, uncertain results, redacted failure reports and audited retry controls offline.
- [ ] Test actual SMTP, verify delayed bounces and rehearse delivery failures in staging. No real mail has been sent.

**Exit check** — Test with controlled inboxes. An email outage leaves the registration intact. Retrying the job delivers once and exposes no other team's details.

## Phase 6 — Organizer console

The local desk supports counts, trends, incomplete rosters, paginated search, full registration workbooks, manual decisions, schedules, notices and emergency pause. Confirm staff enrollment and permissions in staging.

- [ ] Build a protected `/admin` with counts, registration trends, college and track distribution, incomplete teams, pending submissions and remaining capacity where applicable.
- [ ] Add server-authorized search, pagination, filters, application details, review, waitlisting and audited status changes. Separate review, export, staff management and publication permissions.
- [ ] Provide restricted CSV exports with spreadsheet formula protection. Add an audited registration pause switch, event dates, schedule preview, notices and publication controls.
- [ ] Record actor, time, previous state, new state and reason for sensitive actions. Keep sign-in codes, secrets and unnecessary personal details out of logs.

**Exit check** — Verify permissions through the API as well as the UI. Counts match seeded data. A pause immediately blocks new entries while existing receipts remain accessible. Rehearse a rollback.

### Milestone A — Registration launch decision

Complete Phases 1–6 and the relevant reliability checks from Phase 12. Confirm eligibility, dates, capacity, support contact, privacy, consent and retention with the organizer. Rehearse one full registration, member acceptance, second-device recovery, organizer lookup, backup restore and delivery failure in staging.

Keep unfinished journal and pass features clearly labeled or unavailable. With organizer approval, enable the production endpoint and server switch, run a controlled verification, and monitor errors. If verification fails, pause new writes, preserve existing registrations and receipts, and communicate the pause. Never silently substitute a demo success for a live submission.

## Phase 7 — Connected Common Room

The local rehearsal uses the existing room panels for team data, notices and shared versioned drafts. Import is explicit from a journal JSON export. The browser prompt preserves edits on a version conflict. Rehearse real session expiry, device switching and team changes in staging.

- [ ] Load the signed-in student's roster, pending invitations, application status, deadlines and audience-specific notices into the existing in-room panels.
- [ ] Save shared journal drafts to the cloud with conflict handling. Offer explicit import of a local draft into the correct team. Keep sample data isolated and clear private UI state on logout.
- [ ] Keep registration, team confirmation, submission, selection, attendance confirmation and check-in as separate states. Show a real pass only when issued in Phase 10.

**Exit check** — Open the same account on a second device, switch accounts, navigate back and reopen the room. Verify correct data, clean logout, accessible focus, audio continuity and no cross-team leakage.

## Phase 8 — Project submissions

- [x] Implement independent Round 1 and final windows and provisional fields in the [local rehearsal](docs/submissions.md). Real dates remain unset.
- [x] Implement autosave, version history, authorized editing, leader finalization, submission receipt and a server-enforced lock at close.
- [x] Build private file handling with type and size checks, restricted access, expiring download links and cleanup for abandoned uploads. Tested with in-memory files.
- [ ] Approve the provisional requirements, apply the pending migrations in staging and verify real Storage, file safety and separate staff and participant accounts.

**Exit check** — Recover interrupted uploads and concurrent edits. Repeated finalization creates one submission. Reviewers see the correct frozen version. Late changes are blocked.

## Phase 9 — External judging and manual decisions

The organizer chose to skip the judging portal. Do not implement judge accounts, scoring or automated ranking. A super administrator records the team status after manual evaluation. Publishing changes the Common Room status without sending email. Later pass and certificate work is outside the current registration scope.

### Milestone B — Online round ready

Rehearse a complete team submission, review, decision and participant notification using synthetic entries. Match published decisions to the organizer-approved list.

## Phase 10 — Entry passes and check-in

- [ ] Issue individual passes only to eligible confirmed attendees. Replace demo QR contents with opaque, revocable credentials. Reuse the existing pass artwork and download flow.
- [ ] Build an authenticated volunteer scanner and manual lookup. Show minimal identity details, obtain staff confirmation and record attendance atomically.
- [ ] Distinguish valid, already checked in, revoked, invalid and connectivity failure. Define a supervised fallback for poor connectivity and a reconciliation procedure.

**Exit check** — Two scans at once record one check-in. Revoked or replaced passes fail. A sample QR cannot grant entry. Test actual phones and the venue network.

## Phase 11 — Results and certificates

- [ ] Publish approved winners and projects with appropriate consent. Confirm participation and winner certificate eligibility separately.
- [ ] Generate personalized certificates with unique verification IDs. Provide private downloads, controlled email delivery, correction, reissue and revocation.
- [ ] Build a public verification page exposing only approved fields. Keep email addresses and internal identifiers private.

**Exit check** — Verify valid, invalid, corrected and revoked certificates. Run issuance twice and confirm no duplicate records or mail.

## Phase 12 — Reliability and rehearsal

- [ ] Start relevant checks in each phase. Define expected peak concurrency separately from total attendance. Test registration bursts, deadline spikes, database indexes, connection limits, email backlog and simultaneous scans in staging.
- [ ] Exercise role isolation, rate limits, monitoring, redacted errors, backup restoration, release rollback, pause controls and recovery after provider outages.
- [ ] Test real mobile devices, keyboard access, reduced motion, slow networks and venue connectivity. Record measured results, bottlenecks, fixes and remaining risks.
- [ ] Assign owners for incident response, check-in fallback, participant support, data retention and deletion. Rehearse a complete event with synthetic users from invitation to certificate.

**Exit check** — Organizers sign off on recorded rehearsal results and the recovery plan. Confirm who can pause, restore and resume each critical service.

## Testing, publishing and handing over

### Current commands

Run in the repository root with Node installed. Choose a **new empty output directory** for every build. The two browser suites need Playwright resolvable by Node, Chrome installed and matching Firefox and WebKit binaries. See the [workflow](.github/workflows/deploy.yml) for the tested dependency versions.

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
node scripts/package.cjs dist/check-001
node tests/browser.cjs dist/check-001
node tests/engines.cjs dist/check-001
node tests/account.cjs dist/check-001
npm run stage -- dist/release-001
git diff --check
```

The current schedule and browser tests assume a demo build and simulated responses. Keep that coverage and add separate staging integration tests before switching modes. See docs/backend-handoff.md for the local API and read-only smoke commands.

### End every work session here

1. Update the checkpoint at the top, phase status and completed items. Record the smallest next step and exact failing test or dependency if blocked.
2. Inspect the diff and stage only the intended files. Include this handoff in the same commit as the work when practical. Avoid recording a commit's own SHA inside itself.
3. For completed production-safe changes, push to `origin main` per the owner's release workflow. Check `gh run list --branch main --limit 3` and `gh run watch RUN_ID --exit-status` for that commit. Verify affected live routes. Keep unfinished staging work out of production.
4. If interrupted before a push, identify local files and pending migrations. On another machine, retrieve the last pushed checkpoint before continuing. Record no tokens, full email addresses or private data here.

### Session log

| Date | Phase | Completed and verified | Remaining or blocked | Next action |
| --- | --- | --- | --- | --- |
| 15 Dec 2026 | 0 | Ownership, static packaging safeguards and automatic Vercel deployment verified at `1518e34` | No backend resources verified. Demo remains active. | Phase 1.1, inspect tooling and scaffold the TypeScript API. |
| 15 Dec 2026 | 1–3 | Hosted SQL applied. Local API reads Hackwart. Typecheck, five Vitest tests, package, schedule and simulated sign-in at 390 and 1366 px passed. | SMTP deferred by owner, staging recovery and live rehearsal pending. Check latest release in Actions. | Keep production closed. Continue Phase 4 in isolation. |
| 15 Dec 2026 | 4 | Built on `858e460`. Verified both hosted team functions against the migration, eight protected tables, anonymous access denied and registration off. Local database tests and simulated team flows passed at 390 and 1366 px. | Check the Phase 4 Actions run for the two-session PostgreSQL tests and deployment. Hosted sign-in and email remain off. | Start offline Phase 5 templates and tests. Review team defaults before launch. |

| 15 Dec 2026 | 5–7 offline | [Phase 4 release](https://github.com/Lakshyagupta23/hackwarts/actions/runs/49482810167) verified. 12 tests, typecheck, Deno check, package and schedule passed. Rehearsed at 390 and 1366 px. | Automatic approval review blocked hosted mail migration and worker deployment. Neither new migration nor worker is live. SMTP deferred. | Keep live flags off. Review [setup and tests](docs/owl-post.md), then scope Phase 8. |
| 15 Dec 2026 | 8 offline | [Previous release](https://github.com/Lakshyagupta23/hackwarts/actions/runs/49487741228) verified. TypeScript, Deno, 14 tests, packaging, schedule and rehearsal at 390 and 1366 px passed. Participant and organizer receipts matched. | Submission SQL and file worker pending alongside Phases 5–7. No live deadlines or uploads. | Verify the latest main workflow, then start Phase 9 offline. See [submission checks](docs/submissions.md). |

| 15 Dec 2026 | Registration scope | [Previous release](https://github.com/Lakshyagupta23/hackwarts/actions/runs/49491863103) passed. Tested the local three-account flow, inbox, manual decision and full Excel export. 16 tests passed, including 1,001 teams and 3,003 students. | Hosted SQL after Phase 4, real SMTP, staff enrollment and account recovery still need staging. | Verify latest workflow, then follow [registration release checks](docs/registration.md). |

Append a row after each working session. Include the last verified commit or run, test results, pending files or migrations, and any decision the organizer needs to make.
