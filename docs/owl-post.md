# Owl Post rehearsal and release

## Local preview

Run `npm run rehearse` with Node 24 and the repository dependencies installed. Open [the desk](http://127.0.0.1:8791/admin), [the Common Room](http://127.0.0.1:8791/dashboard.html) and [the email gallery](http://127.0.0.1:8791/letters). Set `HW_REHEARSAL_PORT=8792` for the alternate port. This loopback-only server starts a fresh in-memory database. It never loads a provider credential or sends mail. Stop it with Ctrl+C. Never expose this test server over a public tunnel.

The desk simulates an administrator. The room starts with the leader of Midnight Makers. See [the registration walkthrough](registration.md) to switch among sample accounts and inspect the actual queued receipts, invitations and membership confirmations in the local inbox. Restart the rehearsal to discard all changes. The automated project regression tests use `HW_TEST_PROJECTS=yes` only in a separate rehearsal.

## Deferred Gmail setup

The dedicated Gmail sender is deferred. Production has the protected staff console and no provisioned users. Email sign-in, the mail migration and worker are pending. Never put passwords or tokens in chat, GitHub, screenshots, the public site or test fixtures.

1. When ready, enable [Google two-step verification and App Passwords](https://support.google.com/accounts/answer/185833). Keep separate, revocable app passwords for Supabase Auth and the event mail worker.
2. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) in isolated staging. Use the dedicated Gmail address as sender and username, Hackwarts as sender name, `smtp.gmail.com`, implicit TLS on port 465 and the Auth app password. Set OTP length to six digits. Update both the new-account confirmation and returning-user magic link templates with [the sign-in template](../supabase/templates/sign-in.html). Test both paths before enabling public access.
3. On a fresh isolated database apply the registration and mail migrations in order. On an existing project reconcile the installed baseline first as described in [the handoff](backend-handoff.md). Review extensions, role grants and the scheduled job. Keep mail delivery disabled until testing is authorized.
4. Only after hosted approval, deploy [owl-post](../supabase/functions/owl-post/index.ts) to the intended project. The function uses its own database-issued single-use, 50-second ticket in `x-owl-ticket` instead of gateway JWT verification. It accepts no recipient or message input. Keep elevated credentials inside Supabase. Put `HACKWARTS_GMAIL_USER` and `HACKWARTS_GMAIL_PASSWORD` only in that project's Edge Function secrets. Verify outbound TLS and Gmail authentication from the actual runtime. An import check alone does not verify SMTP.
5. With explicit permission for a controlled test, set the singleton worker URL to the exact project function endpoint and insert one `test` job in the private outbox with a fresh source UUID and the event ID. Leave `enabled` false. A test job goes only to the configured sender. Verify receipt in the inbox and inspect delivery state before enabling any participant jobs.
6. Check the [Gmail limits](https://support.google.com/mail/answer/22839) and Supabase Auth rate limits together. The test worker claims up to three jobs per minute and stops after 150 recently attempted jobs per rolling day. Auth sends are separate. Use a domain-backed sender and tested quota for the public event. Do not enable a backlog without reviewing it first.

## Operational behavior

A registration queues one receipt and one invitation per invitee. Joining queues a membership confirmation. Future message types have templates only. Invitation URLs always open the production Common Room, so use only controlled test data until the event goes live. The worker resolves recipients from current database records, checks invitation validity, suppresses known bounces and discards stale jobs after 24 hours. Set the worker URL to null to stop all new dispatches.

Temporary failures retry after 2, 10 and 30 minutes. A successful SMTP handoff is not proof of inbox delivery. SMTP cannot guarantee exactly-once delivery. If a connection breaks after submission or a lease expires, investigate the uncertain outcome before taking any manual action. The desk permits at most two audited manual retries for definitively failed jobs within 24 hours. Permanent SMTP address rejections are suppressed. Delayed non-delivery reports require manual review in the dedicated mailbox. Match the original message ID to the job UUID and use the authorized bounce action. No inbox-reading permission or automatic Gmail bounce ingestion is configured.

Staff must already be enrolled in an authenticator and have an event-scoped role. Reviewers can save private recommendations. Organizers can issue notices, pause registration and review delivery failures. Only super admins can update the paused schedule or export the current filtered page. Staff role assignment and reopening registration remain outside the desk. The public event calendar still needs a coordinated frontend release when dates change.
