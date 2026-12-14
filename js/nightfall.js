// Create a fresh player for each ride, without navigating or changing the visit flag.
window.replayNightfall = function (event) {
  "use strict";
  if (!window.HTMLDialogElement || document.getElementById("nightfall")) return;
  const trigger = event?.currentTarget;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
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
  let idle, stall;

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
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      resumeMusic?.();
    }
  }
  function wake() {
    dialog.classList.remove("quiet");
    clearTimeout(idle);
    if (!film.paused) idle = setTimeout(() => {
      if (!dialog.querySelector(".ride-tools :focus-visible, input:active"))
        dialog.classList.add("quiet");
    }, 2800);
  }
  function waiting() {
    clearTimeout(stall);
    stall = setTimeout(finish, 12000);
  }
  function play() {
    // Keep the first frame and the score together if autoplay needs a gesture.
    if (!board.hidden) {
      board.hidden = true;
      controls.hidden = false;
      skip.focus({ preventScroll: true });
    }
    waiting();
    film.play().catch((error) => {
      if (signal.aborted || error.name === "AbortError") return;
      if (error.name !== "NotAllowedError") return finish();
      clearTimeout(stall);
      pause.textContent = "Play";
      if (film.currentTime === 0) {
        controls.hidden = true;
        board.hidden = false;
        board.focus({ preventScroll: true });
      }
      wake();
    });
  }
  function toggle() {
    if (film.paused) play();
    else film.pause();
  }
  skip.onclick = finish;
  board.onclick = play;
  dialog.oncancel = (event) => {
    event.preventDefault();
    finish();
  };
  dialog.onclose = finish;
  film.onended = film.onerror = finish;
  film.onwaiting = () => { if (!film.paused) waiting(); };
  film.onplaying = () => {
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
    film.muted = !film.muted;
    sound.textContent = film.muted ? "Sound on" : "Mute";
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
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) film.pause();
  }, { signal });
  reduced.addEventListener("change", finish, { signal });
  window.addEventListener("pagehide", finish, { signal });
  window.addEventListener("popstate", finish, { signal });
  document.body.append(dialog);
  dialog.showModal();
  try {
    film.muted = localStorage.getItem("hw_music") === "off";
  } catch {
    // A manual replay still works with browser storage disabled.
  }
  sound.textContent = film.muted ? "Sound on" : "Mute";
  film.poster = "assets/nightfall/" + (portrait ? "phone" : "wide") + "-platform.jpg";
  film.src = "assets/nightfall/Nightfall" + (portrait ? "-portrait" : "") + ".mp4";
  play();
};

// Only automatic playback claims a visit. Privacy and error pages are replay-only.
(() => {
  "use strict";
  if (["privacy", "lost"].includes(document.body.dataset.page)) return;
  const key = "hw_nightfall_seen";
  for (const name of ["localStorage", "sessionStorage"]) {
    try {
      const storage = window[name];
      if (storage.getItem(key)) return;
      storage.setItem(key, "1");
      if (storage.getItem("hw_fx") === "off") return;
    } catch {
      continue;
    }
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches && !location.hash && !navigator.connection?.saveData)
      window.replayNightfall();
    return;
  }
})();
