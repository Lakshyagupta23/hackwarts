# Hackwarts Website (Updated Luxury Dark-Academia Edition)

Open `index.html` or `event.html` in any modern browser. No build step required.

## Structure
- `index.html` — Home (*The Great Hall*)
- `event.html` — Event Details (*The Goblet of Fire*, matching the master mockup)
- `about.html` — About & Contact (*The Order of HackSphere*)
- `register.html` — Registration (*The Invitation*, sealed envelope + 3-step form)
- `privacy.html` — Plain-language Privacy Notice
- `css/style.css` — Master theme with all palette hex values as CSS variables at the top
- `js/config.js` — Single source of truth for dates, venue, team size, tracks, contacts, and `API_URL`
- `js/art.js` — Layered SVG artwork library + automatic `assets/img/` -> SVG fallback loader
- `js/main.js` — Sticky header, Owl Post footer, live IST countdown, FAQ accordion, rules modal, wand+footprints toggle, and demo registration persistence
- `assets/img/` — High-resolution cropped fantasy artwork from the provided asset boards
- `assets/README.md` — Complete list of drop-in image slots for your senior's final PNG/WebP files

## Typography
Uses Google Fonts (`Cinzel Decorative`, `Cinzel`, `Cormorant Garamond`, `Inter`) with `Georgia, serif` fallbacks.


## Frontend preview

Serve this folder over HTTP. The site has no build step. The Common Room at `dashboard.html` uses demo registrations saved by this browser. With no saved team it shows a sample. The pass is a downloadable demo PNG. Its QR stores the demo reference and member number only. Photos last until switching members or leaving the page. Project drafts are kept in local storage and can be exported. The browser demo does not provide real admission, authentication, certificate issuance or online submissions.

The music button uses a local file at `assets/audio/soundtrack.mp3`. On HTTP and HTTPS, `js/navigation.js` replaces the page content while `js/sound.js` keeps one looping player alive. A new tab or refresh starts at zero, after the first interaction if autoplay is blocked. Volume and the sound effects preference are saved on the device. Effects start enabled. Confirm permission to distribute that recording before publishing it. Effects are synthesized in the browser. The invitation plays once per browser and can be replayed in the home footer. Use `CHALLENGE_ANNOUNCEMENT` in `js/config.js` to set the Golden Egg message. The campus map loads from Google Maps on demand. The social preview currently uses the supplied Vercel hostname.

The card renderer in `js/pass.js` uses Kazuhiko Arase’s QRCode library bundled in `js/qr.js` with its license. The Common Room and delivery film share the same renderer.
