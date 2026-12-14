// Browser performance timeline only. Use fixed names without participant data
// and retain just the most recent mark of each kind for long-lived tabs.
window.hwMark = function (name) {
  if (!window.performance?.mark) return;
  const key = "hackwarts:" + name;
  performance.clearMarks(key);
  performance.mark(key);
};

// Create a fresh player for each ride without navigating away from the current page.
window.replayNightfall = function (event) {
  "use strict";
  if (!window.HTMLDialogElement || document.getElementById("nightfall")) return;
  const trigger = event?.currentTarget;
  const dialog = document.createElement("dialog");
  dialog.id = "nightfall";
  dialog.setAttribute("aria-label", "Nightfall — the train to Hackwarts");
  dialog.setAttribute("aria-describedby", "ride-summary");
  dialog.innerHTML = `
    <div class="ride-screen">
      <div class="ride-dusk" aria-hidden="true"></div>
      <video playsinline preload="none" aria-label="The Hackwarts Express"></video>
    </div>
    <p id="ride-summary" hidden>Orchestral music plays as the red Hackwarts Express leaves Platform 9¾.
      Its wheels turn through steam. The train crosses a moonlit lake on golden rails.
      “That idea you keep coming back to? Bring it with you.” The mist clears to reveal a castle lit from within.
      “Welcome to Hackwarts. A 24-hour college hackathon. IPEC, Ghaziabad.”</p>
    <section class="station" aria-labelledby="platform-title" hidden>
      <div class="platform-view" aria-hidden="true">
        <i></i><i></i><i></i><i></i>
        <div class="platform-mist"></div>
      </div>
      <div class="station-brand" aria-hidden="true">Hackwarts</div>
      <div class="platform-copy">
        <div class="platform-service">Night Service</div>
        <h2 id="platform-title">Platform 9¾</h2>
        <p>Your journey to Hackwarts awaits.</p>
        <button type="button" class="ride-board">
          <svg class="ticket-engine" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
            <path d="M8 21V10h32v11M5 10Q24 0 43 10ZM12 20v-6h6l-1 6zm24 0v-6h-6l1 6zM21 16l-1-6h8l-1 6"/>
            <circle cx="24" cy="26" r="10"/><circle cx="24" cy="26" r="7"/>
            <path fill="currentColor" stroke="none" d="m24 20 1.4 4.6L30 26l-4.6 1.4L24 32l-1.4-4.6L18 26l4.6-1.4Z"/>
            <circle cx="9" cy="28" r="3"/><circle cx="39" cy="28" r="3"/>
            <path d="M15 33H4v4h40v-4H33M12 37l-6 7h36l-6-7m-17 0-3 7m13-7 3 7m-8-7v7"/>
          </svg>
          <span>Board the Express</span>
          <svg width="24" height="16" viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M1 8h21m-7-7 7 7-7 7"/></svg>
        </button>
        <button type="button" class="platform-audio">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
            <path d="M3 16v-4a9 9 0 1 1 18 0v4"/><rect x="3" y="13" width="5" height="8" rx="2"/><rect x="16" y="13" width="5" height="8" rx="2"/>
          </svg>
          <span></span><span class="platform-hint">Headphones recommended</span>
        </button>
      </div>
    </section>
    <button type="button" class="ride-skip">Skip intro →</button>
    <button type="button" class="ride-volume" hidden>Mute</button>
    <div class="ride-tools" hidden>
      <button type="button" class="ride-pause">Pause</button>
      <input type="range" min="0" max="33" step="0.1" value="0" aria-label="Journey position">
      <span class="ride-status" role="status" aria-live="polite" hidden>Buffering…</span>
      <button type="button" class="ride-full" hidden aria-label="Enter fullscreen">⛶</button>
    </div>`;
  const film = dialog.querySelector("video");
  if (!film.canPlayType("video/mp4")) return;
  const resumeMusic = window.HWSound?.pauseForIntro();
  const skip = dialog.querySelector(".ride-skip");
  const sound = dialog.querySelector(".ride-volume");
  const station = dialog.querySelector(".station");
  const audioChoice = dialog.querySelector(".platform-audio");
  const board = dialog.querySelector(".ride-board");
  const controls = dialog.querySelector(".ride-tools");
  const pause = dialog.querySelector(".ride-pause");
  const rideStatus = dialog.querySelector(".ride-status");
  const full = dialog.querySelector(".ride-full");
  const seek = dialog.querySelector("input");
  const durationSec = () => (Number.isFinite(film.duration) && film.duration > 0 ? film.duration : 33);
  const controller = new AbortController();
  const { signal } = controller;
  let idle, stall, started = false;

  // Match the clock tower in each film master to the live lake. Measure the
  // contained picture (excluding letterboxing), not the viewport or device type.
  const screen = dialog.querySelector(".ride-screen");
  const dusk = dialog.querySelector(".ride-dusk");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // Allow one timeupdate interval to set up the layers before the first fade.
  const leadTime = 2.1;
  let approach = false, arrival, frame;
  function alignLake() {
    const lake = document.querySelector(".home-hero.scene-ready .lake-scene");
    if (trigger || !lake?.arrivalView || scrollY > 1 || !film.videoWidth) return;
    const box = lake.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const portrait = film.videoHeight > film.videoWidth;
    const fit = Math.min(screen.clientWidth / film.videoWidth, screen.clientHeight / film.videoHeight);
    const w = film.videoWidth * fit, h = film.videoHeight * fit;
    const x = (screen.clientWidth - w) / 2 + w * (portrait ? .611 : .751);
    const y = (screen.clientHeight - h) / 2 + h * (portrait ? .188 : .272);
    // All geometry below uses the lake's 1440 × 720 coordinate system.
    // No movie frame reads or canvas drawing in the transition's frame loop.
    const { sky, moon } = lake.arrivalView();
    const layer = document.createElement("div");
    layer.className = "arrival-lake";
    layer.setAttribute("aria-hidden", "true");
    layer.append(sky, moon);
    Object.assign(layer.style, {
      left: box.left + "px", top: box.top + "px",
      width: box.width + "px", height: box.height + "px",
    });
    film.before(layer);
    const width = w * (portrait ? 1.88 : 1.065);
    return {
      layer, moon, portrait, dx: x - (box.left + box.width * .56), dy: y - (box.top + box.height * .30),
      sx: width / box.width, sy: width / 2 / box.height,
    };
  }
  function resetArrival() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!arrival) return;
    arrival.layer?.remove();
    arrival = null;
    dialog.classList.remove("arriving", "pullback");
    film.style.opacity = screen.style.opacity = dusk.style.opacity = "";
  }
  function smooth(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  }
  // Follow media time through pauses, buffering and scrubbing. Let the score
  // finish naturally and release the modal on ended, with no additional timer.
  function arrive() {
    frame = 0;
    const left = durationSec() - film.currentTime;
    if (signal.aborted || left > leadTime || reduced.matches || !document.body.classList.contains("scene-motion"))
      return resetArrival();
    if (!arrival) {
      dialog.classList.add("arriving");
      arrival = alignLake() || {};
    }
    if (arrival.layer) {
      const { layer, moon, portrait, dx, dy, sx, sy } = arrival;
      const t = smooth((left - .52) / .84);
      layer.style.transform = `translate(${dx * t}px,${dy * t}px) scale(${1 + (sx - 1) * t},${1 + (sy - 1) * t})`;
      // Match the larger moon in the portrait master, then settle at (998,144).
      const mx = portrait ? -18 : -79, my = portrait ? 42 : -10;
      moon.style.transform = `translate(${100 * mx * t / 270}%,${100 * my * t / 270}%) scale(${1 + (portrait ? .82 : .07) * t})`;
      film.style.opacity = smooth((left - 1.28) / .52);
      dialog.classList.toggle("pullback", t > 0);
      dusk.style.opacity = smooth((left - .12) / 1.06);
    }
    screen.style.opacity = smooth(left / (arrival.layer ? .52 : .44));
    if (!film.paused && !film.ended && !film.seeking && film.readyState >= 3)
      frame = requestAnimationFrame(arrive);
  }
  function syncArrival() {
    if (signal.aborted || !started || !Number.isFinite(film.duration)) return;
    const left = film.duration - film.currentTime;
    if (!approach && left <= 5) {
      approach = true;
      dialog.dispatchEvent(new Event("hw:approach"));
    }
    if (left > leadTime) {
      if (arrival) resetArrival();
    }
    else if (!frame) arrive();
  }
  window.addEventListener("resize", () => {
    if (!arrival) return;
    resetArrival();
    syncArrival();
  }, { signal });

  // A private window can share localStorage with another private window.
  // Keep the viewing marker in this tab and leave the audio preference shared.
  function rememberVisit() {
    if (started) return;
    started = true;
    try {
      sessionStorage.setItem("hw_nightfall_seen", "1");
    } catch {
      // The navigation type and referrer still protect reloads and internal links.
    }
  }
  function setMuted(muted) {
    film.muted = muted;
    sound.textContent = muted ? "Enable sound" : "Mute";
    sound.classList.toggle("is-muted", muted);
    audioChoice.querySelector("span").textContent = muted ? "Sound off" : "Sound on";
    audioChoice.setAttribute("aria-label", muted ? "Enable intro sound" : "Mute intro sound");
  }

  function finish(reason) {
    if (signal.aborted) return;
    if (reason?.type === "ended") hwMark("intro-ended");
    if (reason?.type === "error") hwMark("intro-error");
    controller.abort();
    resetArrival();
    clearTimeout(idle);
    clearTimeout(stall);
    film.pause();
    film.removeAttribute("src");
    film.load();
    dialog.close();
    dialog.remove();
    document.body.classList.remove("wand-active");
    document.querySelector("#wand-layer")?.remove();
    if (reason?.type !== "pagehide") {
      document.dispatchEvent(new Event("hw:resume"));
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      resumeMusic?.();
    }
  }
  function wake() {
    if (signal.aborted) return;
    dialog.classList.remove("quiet");
    clearTimeout(idle);
    if (!film.paused) idle = setTimeout(() => {
      if (!dialog.querySelector(".ride-tools :focus-visible, input:active"))
        dialog.classList.add("quiet");
    }, 4000);
  }
  function showStation() {
    station.hidden = false;
    sound.hidden = controls.hidden = true;
    board.disabled = false;
    board.querySelector("span").textContent = "Board the Express";
    if (dialog.open) board.focus({ preventScroll: true });
  }
  function offerPlayback() {
    clearTimeout(stall);
    film.pause();
    pause.textContent = "Play";
    if (!started) showStation();
    wake();
  }
  function waiting() {
    clearTimeout(stall);
    // Keep buffering on slow links. Pausing here would require another gesture
    // even after the browser has enough data to resume on its own.
    stall = setTimeout(() => {
      if (film.paused) return;
      hwMark("intro-buffering");
      if (!station.hidden) board.querySelector("span").textContent = "Buffering...";
      else {
        rideStatus.hidden = false;
        wake();
      }
    }, 8000);
  }
  function play() {
    if (!film.src) {
      const portrait = innerHeight > innerWidth;
      if (station.hidden) film.poster = "assets/nightfall/" + (portrait ? "phone" : "wide") + "-platform.jpg?v=fast1";
      const connection = navigator.connection;
      const lite = connection?.saveData || ["slow-2g", "2g", "3g"].includes(connection?.effectiveType);
      film.src = "assets/nightfall/Nightfall" + (portrait ? "-portrait" : "") +
        (lite ? "-lite" : "") + ".mp4?v=fast1";
    }
    waiting();
    // Keep play() in the original click/keypress, before any animation or await.
    film.play().catch((error) => {
      if (signal.aborted || error.name === "AbortError") return;
      if (error.name !== "NotAllowedError") return finish();
      offerPlayback();
    });
  }
  function toggle() {
    if (film.paused) play();
    else film.pause();
  }
  skip.onclick = () => {
    hwMark("intro-skip");
    rememberVisit();
    finish();
  };
  audioChoice.onclick = () => setMuted(!film.muted);
  board.onclick = () => {
    hwMark("intro-board");
    board.disabled = true;
    board.querySelector("span").textContent = "Departing…";
    play();
  };
  dialog.oncancel = (event) => {
    event.preventDefault();
    skip.onclick();
  };
  dialog.onclose = finish;
  film.onended = film.onerror = finish;
  film.onwaiting = () => { if (!film.paused) waiting(); };
  film.onplaying = () => {
    if (signal.aborted) return;
    if (!started) hwMark("intro-playing");
    if (!station.hidden) {
      station.hidden = true;
      skip.focus({ preventScroll: true });
    }
    sound.hidden = controls.hidden = false;
    rideStatus.hidden = true;
    rememberVisit();
    clearTimeout(stall);
    pause.textContent = "Pause";
    syncArrival();
    wake();
  };
  film.onpause = () => {
    clearTimeout(stall);
    rideStatus.hidden = true;
    pause.textContent = "Play";
    wake();
  };
  film.onloadedmetadata = () => {
    seek.max = String(durationSec());
  };
  film.ontimeupdate = () => {
    syncArrival();
    const total = durationSec();
    seek.max = String(total);
    seek.value = film.currentTime;
    seek.setAttribute("aria-valuetext", Math.floor(film.currentTime) + " of " + Math.round(total) + " seconds");
  };
  film.onseeking = film.onseeked = syncArrival;
  seek.oninput = () => { film.currentTime = Number(seek.value); };
  pause.onclick = toggle;
  sound.onclick = () => {
    setMuted(!film.muted);
    if (film.paused) play();
  };
  // A dialog cannot itself request fullscreen. Expand the whole page instead.
  if (document.fullscreenEnabled && !document.fullscreenElement) {
    full.hidden = false;
    full.onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { full.hidden = true; }
    };
    document.addEventListener("fullscreenchange", () => {
      full.setAttribute("aria-label", document.fullscreenElement ? "Exit fullscreen" : "Enter fullscreen");
    }, { signal });
    signal.addEventListener("abort", () => {
      if (document.fullscreenElement === document.documentElement) document.exitFullscreen().catch(() => {});
    });
  }
  for (const type of ["pointermove", "pointerdown", "focusin", "keydown"]) dialog.addEventListener(type, wake);
  dialog.addEventListener("keydown", (event) => {
    if (!station.hidden || event.target === seek) return;
    if (["ArrowRight", "ArrowLeft"].includes(event.key)) {
      event.preventDefault();
      film.currentTime = Math.max(0, Math.min(durationSec(), film.currentTime + (event.key === "ArrowRight" ? 4 : -4)));
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimeout(stall);
      film.pause();
      if (!started && (board.disabled || station.hidden)) showStation();
    }
  }, { signal });
  window.addEventListener("pagehide", finish, { signal });
  window.addEventListener("popstate", finish, { signal });
  let preferMuted = false;
  try {
    preferMuted = localStorage.getItem("hw_music") === "off";
  } catch {
    // A manual replay still works with browser storage disabled.
  }
  setMuted(preferMuted);
  // Replay is already a user gesture. Only a new arrival needs a ticket.
  if (!trigger) showStation();
  (trigger ? skip : board).autofocus = true;
  document.body.append(dialog);
  dialog.showModal();
  hwMark(trigger ? "intro-replay" : "ticket-visible");
  if (trigger) play();
};

// Privacy and error pages are replay-only. Never mark a skipped eligibility check as seen.
(() => {
  "use strict";
  if (["privacy", "lost"].includes(document.body.dataset.page)) return;
  // The OS motion preference controls the looping page decorations in main.js.
  // The one-time film has its own pause and skip controls. Honor an explicit
  // site opt-out below, but don't infer one from the OS default.
  if (navigator.connection?.saveData) return;
  if (location.hash && location.hash !== "#main") return;
  try {
    if (localStorage.getItem("hw_fx") === "off") return;
  } catch { /* Private browsing may disallow persistent storage. */ }
  try {
    if (sessionStorage.getItem("hw_nightfall_seen")) return;
  } catch {
    if (performance.getEntriesByType("navigation")[0]?.type !== "navigate") return;
  }
  // Following an internal link in another tab shouldn't interrupt that task.
  if (document.referrer && new URL(document.referrer).origin === location.origin) return;
  const poster = document.createElement("link");
  poster.rel = "preload";
  poster.as = "image";
  poster.fetchPriority = "high";
  poster.href = matchMedia("(orientation: portrait)").matches
    ? "assets/nightfall/station-portrait.webp" : "assets/nightfall/station.webp";
  document.head.append(poster);
  window.replayNightfall();
})();
