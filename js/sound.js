(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  function pref(k, v) {
    try {
      return v == null ? localStorage.getItem(k) : localStorage.setItem(k, v);
    } catch {
      return null;
    }
  }
  function make(tag, cls, html) {
    const el = document.createElement(tag);
    el.className = cls;
    if (html) el.innerHTML = html;
    return el;
  }
  const panel = make(
    "section",
    "music",
    `<div class="room-heading"><h2>Sound</h2><button aria-label="Close sound controls" id="mute-panel">×</button></div>
    <div class="music-track"><span>Harry Potter soundtrack</span><button type="button" class="trim" id="music-play">Play</button></div>
    <audio id="ost" preload="none" loop src="assets/audio/soundtrack.mp3?v=128"></audio>
    <label>Music volume <input id="level" type="range" min="0" max="100"></label>
    <label><input type="checkbox" id="cues" checked> Magical sound effects</label>
    <p id="music-note" role="status"></p>`,
  );
  panel.id = "music";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Sound controls");
  document.body.append(panel);
  const audio = $("#ost"),
    play = $("#music-play"),
    level = $("#level"),
    cues = $("#cues"),
    note = $("#music-note");
  let toggle;
  // Remember only explicit Play/Pause choices, never a browser autoplay block.
  let wantsMusic = pref("hw_music") !== "off";
  level.value = pref("hw_volume") ?? 32;
  audio.volume = Number(level.value) / 100;
  cues.checked = pref("hw_cues") !== "off";
  function update() {
    toggle?.classList.toggle("playing", !audio.paused);
    play.textContent = audio.paused ? "Play" : "Pause";
    play.setAttribute("aria-label", play.textContent + " soundtrack");
  }
  function begin() {
    if (!wantsMusic || !audio.paused || audio.error) return;
    audio.play().catch((err) => {
      if (wantsMusic && err.name === "NotAllowedError") note.textContent = "Press Play to start the music.";
      update();
    });
  }
  function interact(event) {
    if (event.target?.closest?.(".replay-intro") || document.querySelector("#nightfall[open]")) return;
    if (event.isTrusted && event.target !== play) begin();
    unlock();
  }
  // A replay borrows the audio channel without changing the saved Play/Pause choice.
  function pauseForIntro() {
    if (audio.paused) return;
    audio.pause();
    return begin;
  }
  function soundPanel(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    (open ? $("#mute-panel") : toggle).focus({ preventScroll: true });
  }
  function attach() {
    panel.hidden = true;
    toggle = $(".sound-toggle");
    toggle.onclick = () => soundPanel(panel.hidden);
    update();
  }
  $("#mute-panel").onclick = () => soundPanel(false);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) soundPanel(false);
  });
  document.addEventListener("pointerdown", (event) => {
    if (!panel.hidden && !panel.contains(event.target) && !toggle.contains(event.target)) {
      panel.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
    }
  });
  level.oninput = () => {
    audio.volume = Number(level.value) / 100;
    pref("hw_volume", level.value);
  };
  play.onclick = () => {
    pref("hw_music", audio.paused ? "on" : "off");
    if (audio.paused) {
      wantsMusic = true;
      begin();
    } else applyPause();
  };
  audio.onplay = () => {
    note.textContent = "";
    update();
  };
  audio.onpause = update;
  audio.onerror = () => {
    note.textContent = "The soundtrack is unavailable.";
    update();
  };
  document.addEventListener("click", interact, true);
  document.addEventListener("keydown", interact, true);
  function applyPause() {
    wantsMusic = false;
    audio.pause();
    note.textContent = "";
    update();
  }
  window.addEventListener("storage", (event) => {
    if (event.key === "hw_music" && event.newValue === "off") applyPause();
  });
  window.addEventListener("pageshow", () => {
    if (pref("hw_music") === "off") applyPause();
  });
  // Leave the soundtrack unloaded until the first visitor gesture.

  let ctx;
  function unlock() {
    if (!cues.checked || !window.AudioContext) return;
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }

  function chime(kind) {
    if (!cues.checked || !ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume().then(() => {
        if (cues.checked && ctx.state === "running") playChime(kind);
      }).catch(() => {});
      return;
    }
    if (ctx.state === "running") playChime(kind);
  }
  function playChime(kind) {
    const t = ctx.currentTime;
    const bell = (freq, delay, length, volume) => {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.0001, t + delay);
      gain.gain.exponentialRampToValueAtTime(volume, t + delay + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + delay);
      osc.stop(t + delay + length + 0.02);
    };
    if (["flame", "paper", "seal"].includes(kind)) {
      const duration = kind === "flame" ? 1.5 : kind === "seal" ? 0.15 : 0.42;
      const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * duration), ctx.sampleRate),
        data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++)
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI) ** 2;
      const src = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        vol = ctx.createGain();
      src.buffer = buffer;
      filter.type = "lowpass";
      filter.frequency.value = kind === "paper" ? 3800 : 680;
      vol.gain.value = kind === "flame" ? 0.43 : 0.16;
      src.connect(filter).connect(vol).connect(ctx.destination);
      src.start();
      if (kind === "seal") bell(109, 0, 0.22, 0.18);
    } else
      [523, 784, 1046].forEach((v, i) =>
        bell(v, i * 0.104, 0.69, 0.043),
      );
  }
  cues.onchange = () => {
    pref("hw_cues", cues.checked ? "on" : "off");
    unlock();
    chime("bell");
  };
  document.addEventListener("hw:sound", (e) => chime(e.detail));
  document.addEventListener("click", (e) => {
    if (e.target.closest("#explore-map,#open-rules-modal,.hat-help,.chronicle-turn,[data-replay]"))
      chime("paper");
    if (e.target.closest("#light-goblet")) chime("flame");
    if (e.target.closest("#track-options input,#download-pass")) chime("bell");
  });
  window.HWSound = { attach, chime, pauseForIntro };
})();
