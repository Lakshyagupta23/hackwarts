// Keep the audio player mounted while navigating the site's static pages.
// Every URL remains a standalone document when opened directly or refreshed.
(() => {
  "use strict";
  const pages = (window.HWPages = {});
  const routes = new Set([
    "",
    "index.html",
    "about.html",
    "event.html",
    "register.html",
    "dashboard.html",
    "privacy.html",
  ]);
  const scripts = new Map();
  let scope, pending;
  const key = (url) => url.pathname + url.search;
  let current = key(location);

  // Dispose page listeners, timers and observers before mounting another view.
  function createScope() {
    const controller = new AbortController();
    const signal = controller.signal;
    function disposeWith(fn) {
      if (signal.aborted) fn();
      else signal.addEventListener("abort", fn, { once: true });
    }
    // Both renderers share one frame-gap sample per browser tick. Stay in
    // the lighter tier until several smooth seconds have passed.
    let lastFrame = 0, slow = 0, smooth = 0, limited = false;
    const lowPower = navigator.hardwareConcurrency <= 4 || navigator.connection?.saveData;
    let scrollingUntil = 0;
    window.addEventListener("scroll", () => { scrollingUntil = performance.now() + 150; },
      { passive: true, signal });
    function lightFrame(now) {
      const gap = now - lastFrame;
      if (gap >= 2 && gap < 250) {
        lastFrame = now;
        slow = Math.max(0, Math.min(24, slow + (gap > 25 ? 3 : -1)));
        smooth = gap <= 21 ? smooth + gap : 0;
        if (slow >= 18) limited = true;
        if (smooth > 4500) limited = false;
      } else if (gap >= 250 || lastFrame === 0) {
        lastFrame = now;
      }
      return lowPower || limited || now < scrollingUntil;
    }
    return {
      lightFrame,
      isScrolling: () => performance.now() < scrollingUntil,
      signal,
      disposeWith,
      dispose: () => controller.abort(),
      listen(target, type, listener, options = {}) {
        target.addEventListener(type, listener, { ...options, signal });
      },
      observe(observer) {
        disposeWith(() => observer.disconnect());
        return observer;
      },
      frame(fn) {
        return requestAnimationFrame((time) => {
          if (!signal.aborted) fn(time);
        });
      },
    };
  }

  function mount() {
    const page = document.body.dataset.page;
    scope = createScope();
    pages.main(scope);
    if (page === "register" || page === "room") window.HWAccount?.(scope);
    window.hwHydrate();
    HWSound.attach();
    function startScenes() {
      if (page === "room") pages.room(scope);
      if (["home", "event", "register"].includes(page)) pages.magic(scope);
      pages.academy(scope);
      if (["home", "room", "register"].includes(page)) pages.scenes(scope);
    }
    const film = document.querySelector("#nightfall[open]");
    if (!film) return startScenes();
    // Prepare the home panorama during the quiet final shot. Its continuous
    // render loop stays asleep while the modal is open, including after a seek.
    function prepare() {
      film.removeEventListener("hw:approach", prepare);
      film.removeEventListener("close", prepare);
      startScenes();
    }
    scope.listen(film, "close", prepare);
    if (page === "home") scope.listen(film, "hw:approach", prepare);
  }

  function loadScript(url) {
    if (!scripts.has(url.pathname)) {
      scripts.set(
        url.pathname,
        new Promise((resolve, reject) => {
          const tag = document.createElement("script");
          tag.src = url.href;
          tag.onload = resolve;
          tag.onerror = (error) => {
            scripts.delete(url.pathname);
            reject(error);
          };
          document.head.append(tag);
        }),
      );
    }
    return scripts.get(url.pathname);
  }
  pages.loadPass = (panel) => Promise.all([panel.dataset.qr, panel.dataset.pass].map(
    (file) => loadScript(new URL(file, document.baseURI)),
  ));
  async function prepare(doc, url) {
    const tasks = [];
    for (const node of doc.querySelectorAll("script[src]")) {
      const src = new URL(node.getAttribute("src"), url);
      if (
        src.origin === location.origin &&
        /\/js\/(account|entries|qr|pass|artifacts|magic|room|scenes|team|journal|submissions)\.js$/.test(src.pathname)
      )
        tasks.push(loadScript(src));
    }
    for (const node of doc.querySelectorAll('link[rel="stylesheet"]')) {
      const href = new URL(node.getAttribute("href"), url);
      if (
        href.origin !== location.origin ||
        !href.pathname.endsWith("/css/scenes.css") ||
        document.querySelector('link[href*="css/scenes.css"]')
      )
        continue;
      tasks.push(
        new Promise((resolve, reject) => {
          const link = document.importNode(node, true);
          link.onload = resolve;
          link.onerror = reject;
          document.head.append(link);
        }),
      );
    }
    await Promise.all(tasks);
  }
  async function navigate(href, back = false) {
    if (!back && scope.confirmNavigation && !scope.confirmNavigation()) return;
    const url = new URL(href, document.baseURI);
    pending?.abort();
    const controller = (pending = new AbortController());
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok || response.redirected) throw Error("Page unavailable");
      const doc = new DOMParser().parseFromString(await response.text(), "text/html");
      if (!doc.body.dataset.page || !doc.getElementById("site-header")) throw Error("Missing page");
      await prepare(doc, url);
      if (controller.signal.aborted) return;
      doc.querySelectorAll("script").forEach((script) => script.remove());
      const savedY = back ? history.state?.scrollY : null;
      if (!back) {
        history.replaceState({ ...history.state, scrollY: window.scrollY }, "");
        history.pushState(null, "", url);
      }
      current = key(url);
      scope.dispose();
      for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
      const music = document.querySelector("#music");
      for (const child of [...document.body.childNodes]) if (child !== music) child.remove();
      document.body.className = "";
      document.body.removeAttribute("style");
      document.body.dataset.page = doc.body.dataset.page;
      document.body.prepend(...doc.body.childNodes);
      document.title = doc.title;
      const metadata =
        'link[rel="canonical"],meta[name="description"],meta[property^="og:"],meta[name^="twitter:"],meta[name="robots"]';
      document.head.querySelectorAll(metadata).forEach((tag) => tag.remove());
      document.head.append(...doc.head.querySelectorAll(metadata));
      mount();
      const target =
        document.getElementById(decodeURIComponent(url.hash.slice(1))) || document.querySelector("main");
      if (target && target.tabIndex < 0) target.setAttribute("tabindex", "-1");
      target?.focus({ preventScroll: true });
      if (Number.isFinite(savedY)) window.scrollTo({ top: savedY, behavior: "instant" });
      else if (url.hash && target) target.scrollIntoView({ behavior: "instant" });
      else window.scrollTo({ top: 0, behavior: "instant" });
    } catch (error) {
      if (controller.signal.aborted) return;
      console.warn("Opening the full page instead.", error);
      location.assign(url.href);
    }
  }

  pages.navigate = navigate;
  document.addEventListener(
    "DOMContentLoaded",
    () => {
      for (const tag of document.scripts) {
        if (tag.src) scripts.set(new URL(tag.src).pathname, Promise.resolve());
      }
      mount();
      if (!/^https?:$/.test(location.protocol)) {
        pages.navigate = (href) => location.assign(href);
        return;
      }
      document.addEventListener("click", (event) => {
        const link = event.target.closest("a[href]");
        if (
          !link ||
          event.defaultPrevented ||
          event.button !== 0 ||
          event.altKey ||
          event.shiftKey ||
          event.metaKey ||
          event.ctrlKey ||
          link.hasAttribute("download") ||
          (link.target && link.target !== "_self")
        )
          return;
        const url = new URL(link.getAttribute("href"), document.baseURI);
        if (
          url.origin !== location.origin ||
          !routes.has(url.pathname.split("/").pop()) ||
          (key(url) === current && url.hash)
        )
          return;
        event.preventDefault();
        if (key(url) === current) {
          pending?.abort();
          window.scrollTo({ top: 0, behavior: "instant" });
        } else navigate(url);
      });
      window.addEventListener("popstate", () => {
        if (key(location) !== current) navigate(location.href, true);
      });
    },
    { once: true },
  );
})();
