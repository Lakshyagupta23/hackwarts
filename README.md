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
