# Hackwarts registration handoff

## Phase 0 infrastructure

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
- The current deployment uploads a static directory. Phase 1 must package
  server functions separately from browser assets and exercise them in a
  staging deployment before switching on live submissions.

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
the original reference. Define how edits after an uncertain response are
handled before enabling live registration.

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
