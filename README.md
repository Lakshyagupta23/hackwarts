# Hackwarts

**Continuing backend work?** Start with the [backend roadmap and session handoff](BACKEND_ROADMAP.md) for the current checkpoint, phase checklists, tests and next task.

Official website for **Hackwarts** (*Where Magic Meets Code*), a 24-hour college hackathon organized by **HackSphere** at **Inderprastha Engineering College (IPEC), Ghaziabad**.

- **Live site:** https://hackwarts-cyan.vercel.app
- **Final round:** 13-14 Feb 2027 (IST, IPEC Ghaziabad)
- **Team size:** 3-5 members (free registration)
- **Prize pool:** ₹1.5 Lakh + goodies & participation certificates
- **Instagram:** [@hacksphereipec](https://www.instagram.com/hacksphereipec/)

---

## Pages

| Page | Title / Role | Key Features |
| --- | --- | --- |
| [`index.html`](index.html) | Home (*The Great Hall*) | Interactive lakeside canvas scene, `Lumos`/`Nox` lighting toggle, Marauder's Map dialog, house tracks preview |
| [`event.html`](event.html) | Event Details (*The Goblet of Fire*) | Live IST countdown, animated Goblet & hourglass, timeline, rulebook modal, prize vault, sponsors, FAQ, Golden Egg, campus map, `.ics` calendar export |
| [`register.html`](register.html) | Registration (*The Invitation*) | 3-step team registration form, Sorting Hat track helper, quill input feedback, per-tab draft persistence, entry delivery film |
| [`dashboard.html`](dashboard.html) | The Common Room | Interactive room scene, hearth toggle, team roster, downloadable `1320x720` QR pass PNG (with optional local photo), local project journal, notice board |
| [`about.html`](about.html) | About & Contact (*The Order of HackSphere*) | Daily Prophet chronicle spread, organizer roles, past HackSphere event stats, Owl Post contact form (`mailto:` draft) |
| [`privacy.html`](privacy.html) | Privacy Notice | Plain-language summary of collected fields, demo storage behavior, and contact details |
| [`404.html`](404.html) | Room 404 | Custom fallback route linking back to Home and Event Details |

---

## Tech Stack & Architecture

The frontend runs as static HTML, CSS and vanilla JavaScript. The server uses Node.js 24, TypeScript, Zod and Supabase. Registration remains a browser demo and email login is disabled. See the [server setup and testing guide](docs/backend-handoff.md).

- **No bundler required for local preview:** Every page works as a standalone HTML document.
- **Persistent-audio navigation ([`js/navigation.js`](js/navigation.js)):** Over HTTP/HTTPS, internal page links swap DOM content in place so the looping soundtrack and audio preferences stay continuous across pages.
- **Procedural 2D canvas scenes:** [`js/scenes.js`](js/scenes.js), [`js/magic.js`](js/magic.js), and [`js/artifacts.js`](js/artifacts.js) render the lakeside castle, candlelight, common room hearth, Goblet of Fire, Sorting Hat, chest, hourglass, house banners, and Marauder's Map, with automatic `prefers-reduced-motion` and scroll throttling support.
- **Asset fallback system ([`js/art.js`](js/art.js)):** Artwork slots load `.avif`/`.webp` assets first and fall back to inline layered SVGs if any image fails to load.
- **Platform 9¾ intro ([`js/nightfall.js`](js/nightfall.js)):** First-visit overlay with responsive landscape/portrait and connection-aware lite video playback (`assets/nightfall/`), plus footer replay on every page.

---

## Project Structure

```text
.
├── .github/workflows/
│   └── deploy.yml           # CI: package, Chrome/Firefox/WebKit Playwright checks, Vercel deploy
├── assets/
│   ├── audio/               # Authorized background soundtrack (soundtrack.mp3)
│   ├── fonts/               # Self-hosted WOFF2 fonts & licenses
│   ├── img/                 # WebP/AVIF illustrations, logos, icons & SVG assets (see assets/README.md)
│   ├── nightfall/           # Platform 9¾ intro videos (standard & lite) and station backdrops
│   └── README.md            # Image slot inventory & dimensions
├── css/
│   ├── style.css            # Master dark-academia theme, palette tokens & page layouts
│   ├── academy.css          # Shared controls, header/footer, dialogs, timeline & mobile sizing
│   ├── scenes.css           # Hero lake poster, Common Room stage & quill overlay styles
│   └── nightfall.css        # Platform 9¾ intro overlay & player controls
├── docs/
│   └── backend-handoff.md   # Registration API contract, payload schema & launch checklist
├── js/
│   ├── config.js            # Single source of truth for dates, tracks, venue, contacts & API_URL
│   ├── entries.js           # Registration adapter (demo localStorage vs live POST to API_URL)
│   ├── main.js              # Shared shell, countdown, wand cursor, registration steps & Owl Post
│   ├── navigation.js        # In-page SPA router, script/style loader & frame-pacing helper
│   ├── sound.js             # Soundtrack player & synthesized WebAudio UI sound effects
│   ├── nightfall.js         # Platform 9¾ video overlay controller
│   ├── academy.js           # Calendar (.ics), Campus Map modal, Sorting Hat helper, timeline & book modal
│   ├── room.js              # Common Room modal panels, photo upload & project draft export
│   ├── pass.js & qr.js      # Downloadable participant demo pass renderer & bundled QRCode library
│   ├── art.js               # Icon & SVG fallback hydrator
│   ├── artifacts.js         # Marauder's Map, Treasure Chest, Hourglass & House Banners
│   ├── magic.js             # Canvas scene scheduler, Sorting Hat, Goblet & delivery film
│   └── scenes.js            # Lakeside panorama, Common Room hearth & registration quill
├── scripts/
│   └── package.cjs          # Builds hashed static/ bundle, sitemap.xml, robots.txt & og:image copies
├── tests/
│   ├── schedule.cjs         # Unit tests for js/config.js schedule boundaries & states
│   ├── browser.cjs          # Chrome Playwright suite (routes, links, layout, registration, motion, audio)
│   └── engines.cjs          # Firefox & WebKit Playwright navigation and participant flow checks
├── vercel.json              # Immutable Cache-Control headers for /static/*
├── *.html                   # Standalone site pages
└── README.md
```

---

## Local Development

For the full API and a local copy of the frontend, use Node 24 and a fresh output path for each release build.

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
npm run dev
```

Open http://localhost:8787. The server loads optional settings from the ignored `.env.local`. Without a project configured, health works and readiness returns 503. Restart after editing the static files. Use the simpler static preview below for frontend-only work.

Serve the repository root over HTTP (required for `js/navigation.js` in-page routing and video range playback):

```bash
# Option 1: Node
npx serve .

# Option 2: Python
python -m http.server 8080
```

Then open `http://localhost:3000` (or `8080`) in your browser.

---

## Configuration & Demo Mode

All event settings live in [`js/config.js`](js/config.js):

- **Demo Mode (`API_URL: null`):** Registration submissions, receipts, QR passes, and Common Room project drafts stay strictly in the visitor's browser (`localStorage` / `sessionStorage`). No data is sent to a server.
- **Live Backend Integration:** Set `API_URL` in [`js/config.js`](js/config.js) to your `POST` endpoint returning `{"reference":"HW-XXXX"}`. See [`docs/backend-handoff.md`](docs/backend-handoff.md) for the exact payload schema, retry idempotency (`clientToken`), and pre-launch checklist.
- **Golden Egg Brief:** Set `CHALLENGE_ANNOUNCEMENT` in [`js/config.js`](js/config.js) to reveal the surprise prompt on `event.html`.
- **Current Pending (`TBD` / Tentative) Items:**
  - `JUDGING_START`, `WINNERS_AT`, and `DISCORD` in `js/config.js`
  - Tentative registration opening/closing & Round 1 dates (`REG_START`, `REG_DEADLINE`, `ROUND1_RESULT_DAY`)
  - Prize breakdown (`Champion`, `Runner Up`, `People's Choice`) & current-year sponsors in `event.html`
  - Data retention timeline in `privacy.html`

---

## Testing, Packaging & Deployment

### Schedule Unit Test
Verify date boundaries and schedule states in [`js/config.js`](js/config.js):

```bash
node tests/schedule.cjs
```

### Production Packaging
Build the content-hashed static bundle into a new empty directory:

```bash
node scripts/package.cjs dist
```

`scripts/package.cjs` hashes `assets/img/`, `assets/fonts/`, `css/`, and `js/` under `static/<hash>/`, keeps `js/config.js?v=<hash>`, `assets/nightfall/`, `assets/audio/`, and `og:image` paths updated, and generates `sitemap.xml` and `robots.txt`.

### Browser E2E Suites (Playwright)
Both suites run against a packaged build directory and require `playwright` installed:

```bash
# Chrome checks (desktop 1366 & mobile 390)
node tests/browser.cjs dist

# Cross-engine checks (Firefox & WebKit)
node tests/engines.cjs dist
```

### CI / Vercel Deployment
Pushing to `main` triggers [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) on `ubuntu-24.04`, which:
1. Installs locked dependencies, typechecks and tests the functions, SQL and browser packaging.
2. Runs `npm run stage -- <fresh-directory>` to package functions alongside the public site.
3. Exercises Chrome, Firefox and WebKit, including simulated account sessions in Chrome.
4. Publishes through Vercel CLI, compares the live pages, sitemap and robots file, and checks the read-only API and disabled switches.

---

## Credits & Licenses

- **Typography:** Self-hosted WOFF2 fonts (`Cinzel Decorative`, `Cinzel`, `Cormorant Garamond`, `Inter`) with license files stored in [`assets/fonts/`](assets/fonts/).
- **QR Code Generator:** Bundled Kazuhiko Arase QRCode library in [`js/qr.js`](js/qr.js) (license included inline).
- **Audio:** Authorized soundtrack at [`assets/audio/soundtrack.mp3`](assets/audio/soundtrack.mp3) paired with WebAudio-synthesized UI effects in [`js/sound.js`](js/sound.js).
