// Run with Playwright installed. All requests are served from the local site files.
require("./schedule.cjs");
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const site = path.resolve(process.argv[2] || ".");
const origin = "https://hackwarts.test";
const routes = ["index", "about", "register", "event", "dashboard", "privacy", "404"];
const issues = [];
const publicUrl = (file) => "https://hackwarts-cyan.vercel.app/" + (file === "index" ? "" : file + ".html");
const local = (url) => path.join(site, url.pathname === "/" ? "index.html" : url.pathname);
const captures = process.env.HW_SCREENSHOTS;
async function check(browser, width) {
  const mobile = width < 641;
  const tab = await browser.newPage({ viewport: { width, height: 820 }, hasTouch: mobile, isMobile: mobile });
  tab.setDefaultTimeout(8500);
  const requests = new Set();
  tab.on("pageerror", (e) => issues.push(tab.url() + " " + e.message));
  await tab.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const assetPath = url.pathname.replace(/^\/static\/[a-f0-9]{16}\//, "/");
    if (
      !/^\/(?:[a-z0-9]+\.html|(?:assets\/(?:img|audio|fonts|nightfall)|js|css)\/[\w.-]+)?$/.test(assetPath) ||
      !fs.existsSync(local(url))
    ) {
      issues.push("Missing asset " + url.pathname);
      return route.fulfill({ status: 404 });
    }
    requests.add(url.pathname);
    // Stream movie ranges like production, without buffering the entire film in Playwright.
    const range = route.request().headers().range?.match(/^bytes=(\d+)-(\d*)$/);
    if (url.pathname.endsWith(".mp4") && range) {
      const size = fs.statSync(local(url)).size;
      const start = Number(range[1]);
      if (start >= size) return route.fulfill({ status: 416, headers: { "Content-Range": "bytes */" + size } });
      const end = Math.min(size - 1, range[2] ? Number(range[2]) : start + 1048575);
      const fd = fs.openSync(local(url), "r");
      const body = Buffer.alloc(end - start + 1);
      try {
        fs.readSync(fd, body, 0, body.length, start);
      } finally {
        fs.closeSync(fd);
      }
      return route.fulfill({
        status: 206, contentType: "video/mp4", body,
        headers: { "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${size}` },
      });
    }
    return route.fulfill({ path: local(url) });
  });
  const go = async (file) => {
    await tab.goto(origin + "/" + file + ".html", { waitUntil: "domcontentloaded", timeout: 25000 });
    // Behind the opaque station ticket the destination is mounted but hidden.
    await tab.waitForSelector(".sound-toggle", { state: "attached" });
    await tab.evaluate(() => document.fonts.ready);
  };
  const capture = async (name) => {
    if (captures)
      await tab.screenshot({
        path: path.join(captures, name + "-" + width + ".jpg"),
        fullPage: true,
        quality: 83,
      });
  };
  // An older visit in shared browser storage must not suppress a new tab.
  await tab.addInitScript(() => {
    if (location.search === "?no-storage") {
      for (const key of ["localStorage", "sessionStorage"]) {
        Object.defineProperty(window, key, {
          get() { throw new DOMException("Storage unavailable", "SecurityError"); },
        });
      }
    } else localStorage.setItem("hw_nightfall_seen", "1");
  });
  const links = new Map();
  const ticket = tab.getByRole("button", { name: "Board the Express" });
  async function checkPlatform() {
    await ticket.waitFor();
    assert(await tab.locator("#nightfall video").evaluate((v) => v.paused && !v.src && v.currentTime === 0));
    assert(await tab.isHidden(".ride-tools"));
    assert.equal(await tab.evaluate(() => sessionStorage.getItem("hw_nightfall_seen")), null);
    assert(![...requests].some((file) => file.endsWith(".mp4")), "Downloaded the film before boarding");
    const rect = await ticket.boundingBox();
    assert(rect.x >= 0 && rect.x + rect.width <= width && rect.y >= 0 && rect.y + rect.height <= 820);
  }
  async function pauseNearEnd(seconds) {
    await tab.locator("#nightfall video").evaluate((v, remaining) => {
      v.pause();
      v.currentTime = v.duration - remaining;
    }, seconds);
    await tab.waitForFunction(() => document.querySelector("#nightfall video")?.seeking === false);
  }
  if (!mobile) {
    // A request failure must release the page and leave the next visit eligible.
    await tab.route("**/*.mp4*", (route) => route.abort("failed"), { times: 1 });
    await go("index");
    await checkPlatform();
    await ticket.click();
    await tab.waitForSelector(".scene-ready");
    assert.equal(await tab.locator("#nightfall").count(), 0);
    assert.equal(await tab.evaluate(() => sessionStorage.getItem("hw_nightfall_seen")), null);
    requests.clear();
  }
  for (const file of routes) {
    await go(file);
    if (file === "index") {
      const movie = tab.locator("#nightfall video");
      await checkPlatform();
      if (mobile) await ticket.tap();
      else await ticket.press("Enter");
      await tab.waitForFunction(() => document.querySelector("#nightfall video")?.currentTime > 0, null, { timeout: 15000 });
      await ticket.waitFor({ state: "hidden" });
      assert(await movie.evaluate((v) => !v.paused && !v.muted && v.volume > 0 && document.querySelector("#ost").paused));
      assert.equal(await movie.evaluate((v) => new URL(v.src).pathname.endsWith("-portrait.mp4")), mobile);
      assert.deepEqual(await movie.evaluate((v) => [v.videoWidth, v.videoHeight]), mobile ? [1080, 1800] : [1920, 1080]);
      assert.equal(await tab.evaluate(() => sessionStorage.getItem("hw_nightfall_seen")), "1");
      assert.equal([...requests].filter((x) => x.endsWith(".mp4")).length, 1);
      await tab.click(".ride-volume");
      assert(await movie.evaluate((v) => v.muted));
      await tab.click(".ride-volume");
      assert(await movie.evaluate((v) => !v.muted && document.querySelector("#ost").paused));
      if (mobile) await tab.click(".ride-skip");
      else await tab.keyboard.press("Escape");
      await tab.waitForSelector("#nightfall", { state: "detached" });
      await tab.waitForSelector(".scene-ready");
      // A new arrival can rewind the final shot, then let the score finish.
      await tab.evaluate(() => sessionStorage.removeItem("hw_nightfall_seen"));
      await go("index");
      await ticket.click();
      await tab.waitForFunction(() => document.querySelector("#nightfall video")?.currentTime > 0);
      await pauseNearEnd(4);
      await tab.waitForSelector(".home-hero.scene-ready", { state: "attached" });
      await pauseNearEnd(1);
      await tab.waitForSelector("#nightfall.pullback .arrival-lake");
      assert.equal(await tab.locator(".arrival-lake canvas").count(), 2);
      assert(await tab.isHidden(".home-hero .lake-scene"));
      await pauseNearEnd(.25);
      const offset = await tab.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect();
        const sky = rect(".arrival-lake"), lake = rect(".home-hero .lake-scene");
        return Math.max(...["x", "y", "width", "height"].map(k => Math.abs(sky[k] - lake[k])));
      });
      assert(offset < 1, "Arrival missed the home panorama");
      await pauseNearEnd(2.5);
      assert.equal(await tab.locator(".arrival-lake, #nightfall.arriving").count(), 0);
      assert(await movie.evaluate(v => v.paused && getComputedStyle(v).opacity === "1"));
      await tab.click(".ride-pause");
      await tab.waitForSelector("#nightfall .arrival-lake");
      await tab.waitForSelector("#nightfall", { state: "detached" });
      assert(await tab.isVisible(".home-hero .lake-scene"));
      assert.equal(await tab.locator(".arrival-lake").count(), 0);
      assert.equal(await tab.locator(".sound-toggle").count(), 1);
      console.log(width, "arrival, rewind and natural ending passed");
      requests.clear();
      await go(file);
      await tab.waitForSelector(".scene-ready");
      assert(![...requests].some((x) => x.endsWith(".mp3")), "Music downloaded before interaction");
      const castle = "/assets/img/lakeside-castle" + (mobile ? "-small" : "");
      const fetched = (name) => [...requests].some((url) => url.endsWith(name));
      assert(fetched(castle + ".avif") && !fetched(castle + ".webp"));
      const hero = "/assets/img/" + (mobile ? "hackwarts-map-mobile" : "academy-at-dusk");
      assert(fetched(hero + ".avif") && !fetched(hero + ".webp"));
      // Local asset bytes before any scroll or interaction, excluding the optional film.
      const bytes = [...requests].reduce((n, s) => n + fs.statSync(path.join(site, s)).size, 0);
      console.log(width, "home local bytes", bytes);
      assert(bytes < (mobile ? 1050000 : 1250000), "Home exceeded its initial asset budget");
      // The castle and moon are scenery. Only the header toggles day and night.
      const landscape = tab.locator(".home-hero");
      const box = await landscape.boundingBox();
      for (const [x, y] of (mobile ? [[0.91, 0.11], [0.93, 0.04]] : [[0.85, 0.38], [0.9, 0.16]])) {
        const point = [box.x + box.width * x, box.y + box.height * y];
        if (mobile) await tab.touchscreen.tap(...point);
        else await tab.mouse.click(...point);
        assert.equal(await tab.locator("dialog[open], .home-hero.lumos").count(), 0);
      }
      const light = tab.locator(".site-header .light-switch");
      await light.click();
      assert.equal(await tab.locator(".home-hero.lumos").count(), 1);
      assert.equal(await light.getAttribute("title"), "Nox");
      await light.click();
      assert.equal(await tab.locator(".home-hero.lumos").count(), 0);
      assert.equal(await light.getAttribute("title"), "Lumos");
      assert.equal(await tab.locator("#explore-map, .map-pins").count(), 0);
      assert.equal(await tab.locator(".home-map-band .hero-actions a").count(), 1);
    }
    assert.equal(await tab.locator("#nightfall").count(), 0, "Intro repeated on " + file);
    assert.equal(await tab.locator("footer .replay-intro").count(), 1, "Missing replay on " + file);
    assert.equal(await tab.getByRole("button", { name: "Open invitation" }).count(), 0);
    assert.equal(await tab.locator(".delivery-preview, #watch-sort, .artifact-trigger").count(), 0);
    if (["dashboard","event"].includes(file)) assert.equal(await tab.locator(".owl-post-sheet").count(), 0);
    if (["index","register","about"].includes(file)) {
      const post=tab.locator(".owl-post-sheet, .post-directory");
      assert.match(await post.innerText(), /Lakshay Mahajan/);
      assert.equal(await post.locator('a[href="tel:+919810883077"]').count(),1);
      assert.equal(await post.locator('a[href="mailto:Lakshaymahajan3605@gmail.com"]').count(),1);
    }
    if (file === "about") {
      assert.equal(await tab.locator(".order-values,#prophet-h,.chronicle-spread").count(),0);
      assert.doesNotMatch(await tab.locator("#contact").innerText(),/sponsorship/i);
      assert(await tab.locator(".role-gallery figure img").count() > 0);
      assert.equal(await tab.locator(".role-gallery :is(button, a)").count(), 0);
    }
    if (file === "dashboard") {
      assert([...requests].some((x) => x.endsWith(mobile ? "/common-room-small.avif" : "/common-room.avif")));
      assert(![...requests].some((x) => x.endsWith("/common-room.webp")));
      assert.equal(await tab.locator('[data-panel="window"], #window').count(), 0);
      await tab.waitForSelector(".scene-ready");
      await tab.click('[data-panel="pass"]');
      await tab.waitForSelector("#student-pass[aria-label]");
      assert.match(await tab.innerText("#pass-summary"), /Midnight Makers/);
      await tab.keyboard.press("Escape");
      for (const panel of ["team", "notices"]) {
        await tab.click('button[data-panel="' + panel + '"]');
        const close = tab.locator("#room-desk[open] .sheet-close");
        await close.waitFor();
        if (mobile) {
          await close.tap();
        } else {
          await close.hover();
          // The SVG's illuminated tip is six CSS pixels from its upper left.
          await tab.waitForFunction(() => {
            const wand = document.querySelector("#wand-cursor.hot");
            if (!wand) return false;
            const {left, top} = wand.getBoundingClientRect();
            return document.elementFromPoint(left + 6, top + 6)?.matches(".sheet-close:hover");
          });
          await tab.mouse.down();
          await tab.mouse.up();
        }
        await tab.waitForSelector("#room-desk", { state: "hidden" });
      }
      const fire = tab.locator("#hearth");
      await fire.click();
      await tab.waitForFunction(() => document.querySelector("#hearth").textContent !== "Steady fire");
    }
    if (file === "event") {
      assert(![...requests].some((x) => x.endsWith("/qr.js")), "Loaded a pass without a receipt");
      await tab.locator("#light-goblet").click();
      const art = tab.locator(":is(.house-banner-slot, .cd-label, .timeturner-side, .vault-chest) > canvas.artifact");
      assert.equal(await art.count(), 7);
      assert.equal(await tab.locator("button canvas.artifact").count(), 0);
      const egg = tab.locator(".egg-reveal");
      await egg.click();
      assert.equal(await egg.getAttribute("aria-expanded"), "true");
      await egg.click();
      await tab.locator("#open-rules-modal").press("Enter");
      await tab.waitForSelector("#rules-modal[open]");
      await tab.keyboard.press("ArrowRight");
      assert.match(await tab.innerText("#rules-modal .page-controls"), /Pages 3–4/);
      await tab.keyboard.press("Escape");
      assert(await tab.evaluate(() => document.activeElement.id === "open-rules-modal"));
      const stages = await tab.evaluate(() => {
        const now = Date.now;
        try {
          return ["EVENT_START", "EVENT_END"].map(key => {
            Date.now = () => Date.parse(HW_CONFIG[key]);
            document.dispatchEvent(new Event("visibilitychange"));
            return document.querySelector("[data-countdown]").textContent;
          });
        } finally {
          Date.now = now;
          document.dispatchEvent(new Event("visibilitychange"));
        }
      });
      assert.deepEqual(stages, ["Hackwarts is live!", "Final concluded"]);
    }
    assert(![...requests].some((x) => x.includes("/nightfall/")), "Intro reloaded on " + file);
    await tab.evaluate(() =>
      Promise.all(
        [...document.images].map((i) => {
          i.loading = "eager";
          return i.decode();
        }),
      ),
    );
    if (file === "index" || file === "event") {
      const selector = file === "index" ? ".exp-grid canvas.artifact" : "#tracks canvas.artifact";
      await tab.locator(selector).first().scrollIntoViewIfNeeded();
      await tab.waitForFunction((selector) => {
        const canvases = [...document.querySelectorAll(selector)];
        return canvases.length > 0 && canvases.every((c) =>
          c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v) => v !== 0)
        );
      }, selector);
      await tab.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    }
    const info = await tab.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      ids: Array.from(document.querySelectorAll("[id]"), (n) => n.id),
      links: Array.from(document.links, (a) => a.href),
      h1: document.querySelectorAll("h1").length,
    }));
    assert.equal(info.h1, 1, file + " heading");
    if (file !== "404") {
      assert.equal(await tab.getAttribute('link[rel="canonical"]', "href"), publicUrl(file));
      assert.equal(await tab.getAttribute('meta[property="og:url"]', "content"), publicUrl(file));
      const image = new URL(await tab.getAttribute('meta[property="og:image"]', "content"));
      assert(fs.existsSync(local(image)), "Missing share image for " + file);
    }
    assert(info.overflow <= 1, file + " overflow " + info.overflow + " at " + width);
    links.set(file, info);
    await capture(file);
    if (!mobile) {
      for (const size of [320, 768, 1024, width]) {
        await tab.setViewportSize({ width: size, height: size === 768 ? 390 : 820 });
        const layout = await tab.evaluate(async () => {
          await document.fonts.ready;
          const header = [...document.querySelectorAll(".header-inner :is(a,button)")]
            .map(el => el.getBoundingClientRect());
          const overlaps = header.some((a, i) => header.slice(i + 1).some(b =>
            Math.min(a.right,b.right) > Math.max(a.left,b.left) + 1 &&
            Math.min(a.bottom,b.bottom) > Math.max(a.top,b.top) + 1));
          return { overlaps, overflow: document.documentElement.scrollWidth > innerWidth + 1 };
        });
        assert.deepEqual(layout, { overlaps: false, overflow: false }, file + " layout at " + size);
      }
    }
  }
  // The standalone portal is outside the student navigation and public sitemap.
  const admin = fs.readFileSync(local(new URL("/admin.html", origin)), "utf8");
  assert(admin.includes('id="staff-email"') && admin.includes('content="noindex,nofollow"'));
  links.set("admin", { links: [], ids: [...admin.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]) });
  for (const [file, info] of links)
    for (const href of info.links) {
      const url = new URL(href);
      if (url.origin !== origin) continue;
      const target = links.get(url.pathname.slice(1).replace(".html", "") || "index");
      assert(target, file + " broken link " + href);
      if (url.hash) assert(target.ids.includes(url.hash.slice(1)), file + " missing anchor " + href);
    }
  console.log(width, "page and link checks passed");
  await go("register");
  const next = () => tab.click(".reg-step:visible [data-next]");
  await next();
  assert((await tab.locator("[aria-invalid=true]").count()) >= 5);
  assert.equal(await tab.locator(".progress-chips li").count(), 3);
  await tab.locator("#reg-errors button").press("Enter");
  assert(await tab.evaluate(() => document.activeElement.id === "r-name"));
  for (const [name, value] of Object.entries({
    name: "Sample Leader",
    email: "lead@example.com",
    college: "Sample College",
    course: "Design",
  }))
    await tab.fill("#r-" + name, value);
  await tab.selectOption("#r-year", { index: 1 });
  await tab.locator(".hat-help").click();
  await tab.locator(".ask-options button").nth(1).click();
  await tab.locator(".choose-track").click();
  assert(await tab.locator("#track-options input").nth(1).isChecked());
  assert.equal(await tab.locator("dialog[open]").count(), 0);
  await tab.locator("#track-options label").nth(2).click();
  await next();
  await tab.fill("#r-team", "Sample team");
  await tab.selectOption("#team-size", "5");
  await tab.fill("#m5n", "Fifth teammate");
  await tab.selectOption("#team-size", "3");
  await tab.reload();
  await tab.selectOption("#team-size", "5");
  assert.equal(await tab.inputValue("#m5n"), "Fifth teammate");
  await tab.selectOption("#team-size", "3");
  for (let i = 2; i <= 3; i++) {
    await tab.fill("#m" + i + "n", "Teammate " + i);
    await tab.fill("#m" + i + "e", "LEAD@example.com");
  }
  await next();
  assert.equal(await tab.locator("#team-members-box .field-err").count(), 2);
  for (let i = 2; i <= 3; i++) await tab.fill("#m" + i + "e", "member" + i + "@example.com");
  await next();
  await tab.click('#reg-form a[href="privacy.html"]');
  await tab.waitForURL("**/privacy.html");
  await tab.goBack();
  await tab.waitForSelector("#review-list");
  await tab.reload();
  const review = await tab.innerText("#review-list");
  assert(
    review.includes("Sample team") && review.includes("Automate") && review.includes("Design — 1st Year"),
  );
  assert(!review.includes("Fifth teammate"));
  assert.equal(await tab.isChecked("#r-consent"), false);
  await capture("review");
  if (await tab.evaluate(() => !HW_CONFIG.API_URL)) {
    await tab.check("#r-consent");
    await tab.click("#reg-submit");
    await tab.waitForURL("**/event.html");
    await tab.waitForSelector("#receipt-demo");
    assert(await tab.evaluate(() => {
      const data = JSON.parse(localStorage.getItem("hw_demo_entries"))[0].data;
      return !["email", "course", "year", "consent", "m2e", "m3e"].some(key => key in data) &&
        performance.getEntriesByName("hackwarts:demo-completed").length === 1;
    }));
    const delivery = tab.locator(".magic-film[open]");
    await delivery.waitFor();
    assert.match(await delivery.getAttribute("aria-label"), /sealed and delivered to the goblet/);
    await delivery.locator("button").click();
    await tab.locator("#replay-delivery").click();
    await delivery.waitFor();
    await delivery.locator("button").click();
    assert(
      await tab.evaluate(
        () =>
          !sessionStorage.getItem("hw_registration_v1") &&
          !("m5n" in JSON.parse(localStorage.getItem("hw_demo_entries"))[0].data),
      ),
    );
    await go("dashboard");
    await tab.click('[data-panel="team"]');
    assert.match(await tab.innerText("#team-title"), /Sample team/);
    await tab.locator("#team-roll button").nth(1).click();
    assert.match(await tab.innerText("#pass-summary"), /Teammate 2/);
    await tab.keyboard.press("Escape");
    assert.equal(await tab.locator('[data-panel="journal"],#project-draft,#journal').count(),0);
    await tab.click('[data-panel="notices"]');
    assert.match(await tab.innerText("#room-dates"),/9 Feb 2027/);
    await tab.keyboard.press("Escape");
    await tab.click('[data-panel="team"]');
    tab.once("dialog", d => d.accept());
    await tab.click("#forget-demo");
    await tab.waitForFunction(() => document.querySelector("#room-status")?.textContent.startsWith("Sample team"));
    assert(await tab.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith("hw_round1_")) &&
      !sessionStorage.getItem("hw_receipt") && !JSON.parse(localStorage.getItem("hw_demo_entries")).length));
  }
  await go("register");
  await tab.fill("#r-name", "Discard me");
  tab.once("dialog", (d) => d.accept());
  await tab.click("#discard-draft");
  await tab.reload();
  assert.equal(await tab.inputValue("#r-name"), "");
  console.log(width, "registration, preview and draft checks passed");
  await tab.emulateMedia({ reducedMotion: "reduce" });
  // Reduced motion keeps the station still, with the ticket available at /.
  await tab.evaluate(() => {
    sessionStorage.removeItem("hw_nightfall_seen");
    localStorage.removeItem("hw_fx");
  });
  requests.clear();
  await tab.goto(origin + "/", { waitUntil: "domcontentloaded" });
  await checkPlatform();
  assert.equal(await tab.locator(".station").evaluate(el => el.getAnimations({ subtree: true }).length), 0);
  await tab.click(".platform-audio");
  await ticket.click();
  await tab.waitForFunction(() => document.querySelector("#nightfall video")?.currentTime > 0, null, { timeout: 15000 });
  assert(await tab.locator("#nightfall video").evaluate(v => v.muted));
  await ticket.waitFor({ state: "hidden" });
  assert.equal(await tab.locator("body.scene-motion").count(), 0);
  await pauseNearEnd(1);
  assert.equal(await tab.locator("#nightfall.arriving").count(), 0);
  await tab.click(".ride-skip");
  await tab.reload();
  assert.equal(await tab.locator("#nightfall,body.scene-motion").count(), 0);
  assert.equal(await tab.evaluate(() => sessionStorage.getItem("hw_nightfall_seen")), "1");
  await tab.evaluate(() => {
    sessionStorage.removeItem("hw_nightfall_seen");
    localStorage.setItem("hw_fx", "off");
  });
  await go("index");
  assert.equal(await tab.locator("#nightfall").count(), 0, "Explicit site opt-out ignored");
  await tab.click(".sound-toggle");
  await tab.waitForFunction(() => !document.querySelector("#ost").paused);
  await tab.click("#mute-panel");
  const replay = async (muted) => {
    await tab.click("footer .replay-intro");
    await tab.waitForFunction(() => document.querySelector("#nightfall video")?.currentTime > 0, null, { timeout: 15000 });
    assert.equal(await tab.locator("#nightfall video").evaluate((film) => film.muted), muted);
    assert(await tab.evaluate(() => document.querySelector("#ost").paused));
    await tab.click(".ride-skip");
    await tab.waitForSelector("#nightfall", { state: "detached" });
    assert(await tab.evaluate(() => document.activeElement.matches(".replay-intro") &&
      sessionStorage.getItem("hw_nightfall_seen") === "1"));
  };
  // Check that slower connections keep audio and select the lighter film.
  await tab.evaluate(() => Object.defineProperty(navigator, "connection", {
    configurable: true, value: { effectiveType: "3g" },
  }));
  requests.clear();
  await replay(false);
  assert([...requests].some((x) => x.endsWith(mobile ? "/Nightfall-portrait-lite.mp4" : "/Nightfall-lite.mp4")));
  await tab.waitForFunction(() => !document.querySelector("#ost").paused);
  await tab.click(".sound-toggle");
  await tab.click("#music-play");
  await tab.reload();
  await tab.click('.main-nav a[href="about.html"]');
  await tab.waitForURL("**/about.html");
  assert.equal(await tab.getAttribute('link[rel="canonical"]', "href"), publicUrl("about"));
  await replay(true);
  await tab.keyboard.press("Tab");
  assert(
    await tab.evaluate(
      () => document.querySelector("#ost").paused && localStorage.getItem("hw_music") === "off",
    ),
  );
  if (!mobile) {
    // Simulate a live form left open across both boundaries. Never send data.
    await go("register");
    const access = await tab.evaluate(() => {
      const now = Date.now;
      HW_CONFIG.API_URL = "https://example.invalid/";
      try {
        return [["REG_START",-1], ["REG_START",0], ["REG_DEADLINE",0]].map(([key,delta]) => {
          Date.now = () => Date.parse(HW_CONFIG[key]) + delta;
          document.dispatchEvent(new Event("visibilitychange"));
          return !document.querySelector("#reg-form-wrap").hidden;
        });
      } finally {
        Date.now = now;
        HW_CONFIG.API_URL = null;
      }
    });
    assert.deepEqual(access,[false,true,false]);
    await tab.emulateMedia({ reducedMotion: "no-preference" });
    await tab.goto(origin + "/index.html?no-storage");
    await ticket.waitFor();
    assert(await tab.locator("#nightfall video").evaluate(v => !v.src));
    await tab.click(".ride-skip");
    await tab.reload();
    assert.equal(await tab.locator("#nightfall").count(), 0, "Blocked storage repeated the intro on refresh");
  }
  await tab.close();
  console.log(width, "motion, keyboard and music checks passed");
}

async function checkEntryRecovery(browser) {
  const tab = await browser.newPage();
  const posts = [];
  // These URLs are intercepted in the test browser. No API is deployed.
  await tab.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/mock-entry") {
      posts.push(request.postDataJSON());
      if (posts.length === 1) return route.fulfill({ status: 503 });
      if (posts.length === 2) return route.fulfill({ json: { reference: " " } });
      return route.fulfill({ json: { reference: "HW-TEST42" } });
    }
    if (url.pathname === "/js/config.js" && request.frame().url().includes("mock-live")) {
      const config = fs.readFileSync(local(url), "utf8");
      return route.fulfill({ contentType: "text/javascript", body: config
        .replace("API_URL: null", 'API_URL: "/mock-entry"')
        .replace(/REG_START: "[^"]+"/, 'REG_START: "2001-01-01T00:00:00Z"')
        .replace(/REG_DEADLINE: "[^"]+"/, 'REG_DEADLINE: "2099-12-31T00:00:00Z"')
        .replace(/(EVENT_START|EVENT_END|ROUND1_RESULT_DAY): "[^"]+"/g, "$1: null") });
    }
    return route.fulfill({ path: local(url) });
  });
  await tab.addInitScript(() => {
    localStorage.setItem("hw_fx", "off");
    localStorage.setItem("hw_music", "off");
  });
  await tab.goto(origin + "/register.html");
  const saved = await tab.evaluate(async () => {
    const payload = {
      name: "Demo", college: "Sample College", team: "Test", size: "3", track: "Create",
      m2n: "Two", m3n: "Three", clientToken: "retry-test",
    };
    const submit = () => HWEntries.submit(payload, new AbortController().signal);
    const write = Storage.prototype.setItem;
    try {
      Storage.prototype.setItem = () => { throw new Error("Storage full"); };
      let failed = false;
      try { await submit(); } catch { failed = true; }
      Storage.prototype.setItem = function (key, value) {
        if (this === sessionStorage) throw new Error("Tab storage unavailable");
        write.call(this, key, value);
      };
      const first = await submit(), second = await submit();
      return failed && first.reference === second.reference && HWEntries.teams().length === 1 &&
        HWEntries.receipt().reference === first.reference && HWEntries.takeAnimation() && !HWEntries.takeAnimation();
    } finally { Storage.prototype.setItem = write; }
  });
  assert(saved, "Demo retry or receipt fallback failed");
  assert.equal(posts.length, 0);
  await tab.goto(origin + "/register.html?mock-live");
  assert(await tab.evaluate(() => HWEntries.teams().length === 0 && !HWEntries.receipt()));
  await tab.fill("#r-name", "Test Leader");
  await tab.fill("#r-email", "lead@example.com");
  await tab.fill("#r-phone", "+91 90000 00001");
  await tab.fill("#r-course", "Design");
  await tab.fill("#r-college", "Sample College");
  await tab.selectOption("#r-year", { index: 1 });
  await tab.click(".reg-step:visible [data-next]");
  await tab.fill("#r-team", "Sample");
  for (let i = 2; i <= 3; i++) {
    await tab.fill("#m" + i + "n", "Member " + i);
    await tab.fill("#m" + i + "e", i + "@example.com");
    await tab.fill("#m" + i + "p", "0900000000"+i);
    await tab.fill("#m" + i + "c", "Sample College");
    await tab.fill("#m" + i + "b", "Design");
    await tab.selectOption("#m" + i + "y", {index:1});
  }
  await tab.click(".reg-step:visible [data-next]");
  await tab.check("#r-consent");
  for (let i = 0; i < 2; i++) {
    await tab.click("#reg-submit");
    await tab.waitForSelector("#reg-submit:enabled");
    assert.match(await tab.innerText("#reg-errors"), /couldn’t confirm/);
    assert(await tab.evaluate(() => !!sessionStorage.getItem(HWEntries.draftKey) && !HWEntries.receipt()));
  }
  await tab.click("#reg-submit");
  await tab.waitForSelector("#receipt-ref");
  assert.equal(await tab.innerText("#receipt-ref"), "HW-TEST42");
  assert.equal(posts.length, 3);
  assert(posts[0].clientToken && posts.every(p => p.clientToken === posts[0].clientToken));
  assert(await tab.evaluate(() => !sessionStorage.getItem(HWEntries.draftKey) &&
    JSON.parse(localStorage.getItem("hw_demo_entries")).length === 1));
  await tab.close();
  console.log("Storage recovery, duplicate retry and simulated API responses passed");
}
async function checkFallback(browser) {
  const tab = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 660 } });
  await tab.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    return route.fulfill({ path: local(url) });
  });
  for (const page of routes.filter(page => page !== "404")) {
    await tab.goto(origin + "/" + page + ".html");
    assert(await tab.isVisible(".basic-nav"));
    assert.equal(await tab.locator("form:visible").count(), 0);
    if (page === "event") assert(await tab.isVisible('#info [data-event-label="final"]'));
  }
  await tab.close();
  console.log("JavaScript-disabled navigation and event details passed");
}
(async () => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--mute-audio"] });
  try {
    for (const width of [1366, 390]) await check(browser, width);
    await checkFallback(browser);
    await checkEntryRecovery(browser);
    assert.deepEqual(issues, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e, issues);
  process.exitCode = 1;
});
