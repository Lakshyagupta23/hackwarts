// Create a fresh player for each ride without navigating away from the current page.
window.replayNightfall = function (event) {
  "use strict";
  if (!window.HTMLDialogElement || document.getElementById("nightfall")) return;
  const trigger = event?.currentTarget;
  const portrait = innerHeight > innerWidth;
  const dialog = document.createElement("dialog");
  dialog.id = "nightfall";
  dialog.setAttribute("aria-label", "Nightfall — the train to Hackwarts");
  dialog.innerHTML = `
    <video playsinline preload="none" aria-describedby="ride-summary"></video>
    <p id="ride-summary" hidden>A steam train leaves Platform 9¾. That idea you keep coming back to? Bring it with you. Golden rails lead across the lake to Hackwarts, a 24-hour college hackathon at IPEC, Ghaziabad.</p>
    <button type="button" class="ride-skip" autofocus>Skip intro →</button>
    <button type="button" class="ride-volume">Mute</button>
    <button type="button" class="ride-board" hidden>Board the train <span aria-hidden="true">→</span></button>
    <div class="ride-tools">
      <button type="button" class="ride-pause">Pause</button>
      <input type="range" min="0" max="33" step="0.1" value="0" aria-label="Journey position">
      <button type="button" class="ride-full" hidden aria-label="Enter fullscreen">⛶</button>
    </div>`;
  const film = dialog.querySelector("video");
  if (!film.canPlayType("video/mp4")) return;
  const resumeMusic = window.HWSound?.pauseForIntro();
  const skip = dialog.querySelector(".ride-skip");
  const sound = dialog.querySelector(".ride-volume");
  const board = dialog.querySelector(".ride-board");
  const controls = dialog.querySelector(".ride-tools");
  const pause = dialog.querySelector(".ride-pause");
  const full = dialog.querySelector(".ride-full");
  const seek = dialog.querySelector("input");
  const controller = new AbortController();
  const { signal } = controller;
  let idle, stall, started = false;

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
  }

  function finish(reason) {
    if (signal.aborted) return;
    controller.abort();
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
    }, 2800);
  }
  function offerPlayback() {
    clearTimeout(stall);
    film.pause();
    pause.textContent = "Play";
    if (!started) {
      setMuted(preferMuted);
      controls.hidden = true;
      board.hidden = false;
      board.focus({ preventScroll: true });
    }
    wake();
  }
  function waiting() {
    clearTimeout(stall);
    // Never dismiss a slow-loading train behind the visitor's back.
    stall = setTimeout(offerPlayback, 20000);
  }
  function play(tryMuted = false) {
    if (!board.hidden) {
      board.hidden = true;
      controls.hidden = false;
      skip.focus({ preventScroll: true });
    }
    waiting();
    film.play().catch((error) => {
      if (signal.aborted || error.name === "AbortError") return;
      if (error.name !== "NotAllowedError") return finish();
      // Start the film without a click when only audible autoplay is blocked.
      if (tryMuted && !film.muted) {
        setMuted(true);
        return play(false);
      }
      offerPlayback();
    });
  }
  function toggle() {
    if (film.paused) play();
    else film.pause();
  }
  skip.onclick = () => {
    rememberVisit();
    finish();
  };
  board.onclick = () => play();
  dialog.oncancel = (event) => {
    event.preventDefault();
    skip.onclick();
  };
  dialog.onclose = finish;
  film.onended = film.onerror = finish;
  film.onwaiting = () => { if (!film.paused) waiting(); };
  film.onplaying = () => {
    if (signal.aborted) return;
    rememberVisit();
    clearTimeout(stall);
    pause.textContent = "Pause";
    wake();
  };
  film.onpause = () => {
    clearTimeout(stall);
    pause.textContent = "Play";
    wake();
  };
  film.ontimeupdate = () => {
    seek.value = film.currentTime;
    seek.setAttribute("aria-valuetext", Math.floor(film.currentTime) + " of 33 seconds");
  };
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
    if (!board.hidden || event.target === seek) return;
    if (["ArrowRight", "ArrowLeft"].includes(event.key)) {
      event.preventDefault();
      film.currentTime = Math.max(0, Math.min(33, film.currentTime + (event.key === "ArrowRight" ? 4 : -4)));
    }
  });
  let startOnReturn = document.hidden;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      startOnReturn = !started && board.hidden && !film.paused;
      clearTimeout(stall);
      film.pause();
    } else if (startOnReturn) {
      startOnReturn = false;
      play(true);
    }
  }, { signal });
  window.addEventListener("pagehide", finish, { signal });
  window.addEventListener("popstate", finish, { signal });
  document.body.append(dialog);
  dialog.showModal();
  let preferMuted = false;
  try {
    preferMuted = localStorage.getItem("hw_music") === "off";
  } catch {
    // A manual replay still works with browser storage disabled.
  }
  setMuted(preferMuted);
  film.poster = "assets/nightfall/" + (portrait ? "phone" : "wide") + "-platform.jpg?v=fast1";
  film.src = "assets/nightfall/Nightfall" + (portrait ? "-portrait" : "") + ".mp4?v=fast1";
  if (!startOnReturn) play(true);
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
  window.replayNightfall();
})();
