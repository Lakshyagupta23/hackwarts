# Hackwarts Image Asset Slots

Every major artwork slot in the Hackwarts website checks for an image file in `assets/img/` first.
If the file is not present (or fails to load), the site automatically renders its layered SVG artwork fallback from `js/art.js` with zero code changes required.

To replace any artwork with your senior's finished illustrations, simply drop a file with the exact filename below into `assets/img/`.

| Slot / Artwork | Filename (`assets/img/`) | Recommended Size | Transparency Needed | Current Status |
|---|---|---|---|---|
| Goblet of Fire (Hero) | `goblet.png` | 520 × 640 px | Yes (PNG/WebP alpha) | Layered SVG fallback active |
| Castle on Cliff & Moon | `castle-moon.webp` | 800 × 450 px | No (blends into midnight) | Populated from asset board |
| Gothic Arches & Candles | `bg-arches.webp` | 800 × 450 px | No | Populated from asset board |
| Old Leather Book Stacks | `bg-books.webp` | 800 × 450 px | No | Populated from asset board |
| Night Bridge & Castle | `bridge-castle.webp` | 1200 × 420 px | No | Populated from asset board |
| Parchment Texture | `parchment.webp` | 1200 × 420 px | Optional (torn edges) | Populated from asset board |
| Hackwarts Journey Map | `journey-map.webp` | 1200 × 420 px | No | Populated from asset board |
| Snowy Owl (Owl Post) | `owl.png` (or `owl.webp`) | 320 × 320 px | Yes preferred | `owl.webp` populated + SVG fallback |
| Armillary Sphere | `armillary.webp` | 360 × 360 px | Yes preferred | Populated from asset board |
| Time-Turner (FAQ) | `time-turner.png` (or `.webp`) | 240 × 340 px | Yes preferred | `time-turner.webp` populated + SVG fallback |
| Treasure Chest (Prizes) | `treasure-chest.png` | 480 × 360 px | Yes (PNG alpha) | Layered SVG fallback active |
| Golden Egg (Surprise) | `golden-egg.png` | 320 × 420 px | Yes (PNG alpha) | Layered SVG fallback active |
| Wax-Sealed Envelope | `envelope-seal.webp` | 500 × 320 px | No | Populated from asset board |
| House Banner: Innovate | `banner-innovate.png` | 220 × 320 px | Yes (pennant bottom) | Layered SVG fallback active |
| House Banner: Create | `banner-create.png` | 220 × 320 px | Yes (pennant bottom) | Layered SVG fallback active |
| House Banner: Automate | `banner-automate.png` | 220 × 320 px | Yes (pennant bottom) | Layered SVG fallback active |
| House Banner: Beyond | `banner-beyond.png` | 220 × 320 px | Yes (pennant bottom) | Layered SVG fallback active |
