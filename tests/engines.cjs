// Smoke-test the packaged site without contacting production or a real API.
const engines = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const site = path.resolve(process.argv[2] || ".");
const origin = "https://hackwarts.test";
const routes = ["index", "register", "event", "dashboard", "about", "privacy"];

async function check(name) {
  const browser = await engines[name].launch(name === "chromium" ? { channel: "chrome" } : {});
  try {
    const errors = [];
    const tab = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    tab.setDefaultTimeout(15000);
    tab.on("pageerror", err => errors.push(err.message));
    await tab.addInitScript(() => localStorage.setItem("hw_music", "off"));
    await tab.route("**/*", route => {
      const url = new URL(route.request().url());
      const file = path.join(site, url.pathname === "/" ? "index.html" : url.pathname);
      if (url.origin !== origin || !fs.existsSync(file) || file.endsWith(".mp4")) {
        errors.push("Unexpected request " + url.pathname);
        return route.abort();
      }
      return route.fulfill({ path: file });
    });
    await tab.goto(origin + "/");
    await tab.locator(".ride-skip").press("Enter");
    await tab.waitForSelector(".home-hero.scene-ready");
    for (const page of routes) {
      if (page === "privacy") await tab.click('footer a[href="privacy.html"]');
      else if (page !== "index") await tab.click('.main-nav a[href="' + page + '.html"]');
      await tab.waitForURL(origin + (page === "index" ? "/" : "/" + page + ".html"));
      await tab.waitForSelector("main h1");
      assert.equal(await tab.locator("#nightfall").count(), 0);
      assert.equal(await tab.locator("#ost").count(), 1);
      assert(await tab.evaluate(() => document.querySelector("#ost").paused));
      assert(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), page + " overflow");
      if (page === "register") {
        await tab.locator("[data-next]").first().press("Enter");
        assert.equal(await tab.evaluate(() => document.activeElement.id), "r-name");
        await tab.fill("#r-name", "Test Student");
        await tab.reload();
        await tab.waitForSelector(".main-nav");
        assert.equal(await tab.inputValue("#r-name"), "Test Student");
      }
      if (page === "event") {
        await tab.locator("#open-rules-modal").press("Enter");
        await tab.waitForSelector("#rules-modal[open]");
        await tab.keyboard.press("Escape");
        await tab.waitForSelector("#rules-modal[open]", { state: "detached" });
        assert.equal(await tab.evaluate(() => document.activeElement.id), "open-rules-modal");
      }
      if (page === "dashboard") {
        await tab.click('[data-panel="pass"]');
        await tab.waitForSelector("#student-pass[aria-label]");
        assert.match(await tab.innerText("#pass-summary"), /Midnight Makers/);
        await tab.keyboard.press("Escape");
      }
    }
    await tab.goBack();
    await tab.waitForSelector("#contact-form");
    assert.deepEqual(errors, []);
    console.log(name, browser.version(), "navigation, keyboard, draft and pass passed");
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const name of process.argv.length > 3 ? process.argv.slice(3) : ["firefox", "webkit"]) await check(name);
})().catch(err => { console.error(err); process.exitCode = 1; });
