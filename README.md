# Hackwarts Website (Luxury Dark-Academia Edition)

Serve this folder over HTTP (for example `npx serve .` or `python -m http.server`). No build step is required for local preview; `scripts/package.cjs` builds the hashed static bundle used by `.github/workflows/deploy.yml`.

## Structure
- `index.html` — Home (*The Great Hall*)
- `event.html` — Event Details (*The Goblet of Fire*)
- `about.html` — About & Contact (*The Order of HackSphere*)
- `register.html` — Registration (*The Invitation*, 3-step form + tab draft persistence)
- `dashboard.html` — Common Room (demo participant dashboard, team roll, QR pass & project journal)
- `privacy.html` — Plain-language Privacy Notice
- `404.html` — Custom fallback page
- `css/style.css`, `css/academy.css`, `css/scenes.css`, `css/nightfall.css` — Master theme, shared controls/dialogs, canvas scenes, and Platform 9¾ intro overlay
- `js/config.js` — Single source of truth for dates, venue, team size, tracks, contacts, and `API_URL` (demo mode when `null`; `JUDGING_START`, `WINNERS_AT`, `DISCORD`, and `INSTAGRAM` remain unset/TBD until confirmed)
- `js/nightfall.js` — Platform 9¾ intro film overlay (`assets/nightfall/`)
- `js/navigation.js` — In-page router over HTTP/HTTPS that preserves `#music` playback across pages
- `js/sound.js` — Soundtrack player (`assets/audio/soundtrack.mp3`) and synthesized WebAudio effects
- `js/art.js`, `js/artifacts.js`, `js/magic.js`, `js/scenes.js` — SVG/image fallback loader, Marauder's Map, animated artifacts, lakeside/common-room scenes, and quill feedback
- `js/main.js`, `js/academy.js`, `js/room.js`, `js/pass.js`, `js/qr.js` — Shell, countdown, registration flow, timeline, rules book, Common Room, and demo QR pass renderer
- `scripts/package.cjs`, `tests/browser.cjs`, `.github/workflows/deploy.yml` — Asset-hashing packager, Playwright browser test suite, and Vercel CI deployment

## Typography
Uses self-hosted WOFF2 fonts in `assets/fonts/` (`Cinzel Decorative`, `Cinzel`, `Cormorant Garamond`, `Inter`) with `Georgia, serif` fallbacks.

## Frontend preview & production notes

The Common Room at `dashboard.html` uses demo registrations saved by this browser. With no saved team it shows a sample. The pass is a downloadable demo PNG. Its QR stores the demo reference and member number only. Photos stay in the current tab only. Project drafts are kept in `localStorage` and can be exported. The browser demo does not provide real admission, authentication, certificate issuance, or online submissions.

The music button uses `assets/audio/soundtrack.mp3`. On HTTP and HTTPS, `js/navigation.js` swaps page content while `js/sound.js` keeps one looping player alive. Volume and the sound effects preference are saved on the device. Confirm permission to distribute `assets/audio/soundtrack.mp3` before public launch. Use `CHALLENGE_ANNOUNCEMENT` in `js/config.js` to set the Golden Egg message. The campus map loads from Google Maps on demand. Social preview metadata (`og:image`) targets `https://hackwarts-cyan.vercel.app/assets/img/hackwarts-map-scene.webp`.

The card renderer in `js/pass.js` uses Kazuhiko Arase’s QRCode library bundled in `js/qr.js` with its license. The Common Room and delivery film share the same renderer.
