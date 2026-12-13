(() => {
  "use strict";
  const $ = (s) => document.querySelector(s),
    all = (s) => [...document.querySelectorAll(s)],
    C = HW_CONFIG,
    body = document.body;
  const on = () => body.classList.contains("scene-motion");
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
  function pop(title, markup) {
    const d = make(
      "dialog",
      "mini-window",
      '<h2 id="pop-title"></h2>' + markup + '<form method="dialog"><button class="trim">Close</button></form>',
    );
    d.querySelector("h2").textContent = title;
    d.setAttribute("aria-labelledby", "pop-title");
    body.append(d);
    d.addEventListener("close", () => d.remove(), { once: true });
    d.showModal();
    return d;
  }
  function turn(el) {
    if (on())
      el.animate(
        [
          { transform: "perspective(850px) rotateY(-52deg)", opacity: 0.4, transformOrigin: "left" },
          { transform: "none", opacity: 1, transformOrigin: "left" },
        ],
        { duration: 450, easing: "ease-out" },
      );
  }
  // Keep playback opt-in. Resume from the same position after ordinary navigation.
  const toggle = $(".sound-toggle");
  const panel = make(
    "section",
    "music",
    `<div class="room-heading"><h2>Sound</h2><button aria-label="Close sound controls" id="mute-panel">×</button></div>
<p>Harry Potter soundtrack</p><audio id="ost" controls preload="none" loop src="assets/audio/soundtrack.mp3"></audio>
<label>Music volume <input id="level" type="range" min="0" max="100"></label>
<label><input type="checkbox" id="cues"> Magical sound effects</label>
<p id="music-note" role="status"></p>`,
  );
  panel.id = "music";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Sound controls");
  body.append(panel);
  const audio = $("#ost"),
    level = $("#level"),
    cues = $("#cues");
  level.value = pref("hw_volume") ?? 32;
  audio.volume = +level.value / 100;
  cues.checked = pref("hw_cues") === "on";
  let pos = 0,
    resume = false,
    leaving = false;
  try {
    pos = +sessionStorage.hw_pos || 0;
    resume = sessionStorage.hw_play === "on";
  } catch {}
  function remember() {
    try {
      sessionStorage.hw_pos = String(audio.currentTime || pos);
      sessionStorage.hw_play = audio.paused ? "off" : "on";
    } catch {}
  }
  function soundPanel(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", open);
    if (open) {
      $("#mute-panel").focus();
      audio.preload = "metadata";
    } else toggle.focus({ preventScroll: true });
  }
  toggle.onclick = () => soundPanel(panel.hidden);
  $("#mute-panel").onclick = () => soundPanel(false);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) soundPanel(false);
  });
  document.addEventListener("pointerdown", (e) => {
    if (!panel.hidden && !panel.contains(e.target) && !toggle.contains(e.target)) {
      panel.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
    }
  });
  level.oninput = () => {
    audio.muted = false;
    audio.volume = +level.value / 100;
  };
  audio.onvolumechange = () => {
    level.value = Math.round(audio.volume * 100);
    pref("hw_volume", level.value);
  };
  audio.onloadedmetadata = () => {
    if (pos && pos < audio.duration) audio.currentTime = pos;
    pos = 0;
  };
  audio.onplay = () => {
    resume = true;
    toggle.classList.add("playing");
    remember();
    $("#music-note").textContent = "";
  };
  audio.onpause = () => {
    toggle.classList.remove("playing");
    if (!leaving) {
      resume = false;
      remember();
    }
  };
  audio.onerror = () => ($("#music-note").textContent = "The local soundtrack is unavailable.");
  function restart() {
    audio.play().catch(() => ($("#music-note").textContent = "Press play to resume the soundtrack."));
  }
  if (resume) restart();
  addEventListener("pagehide", () => {
    leaving = true;
    remember();
    audio.pause();
  });
  addEventListener("pageshow", (e) => {
    leaving = false;
    if (e.persisted)
      try {
        if (sessionStorage.hw_play === "on") {
          audio.currentTime = +sessionStorage.hw_pos || 0;
          restart();
        }
      } catch {}
  });
  let ctx;
  function unlock() {
    if (!cues.checked || !window.AudioContext) return;
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }

  // On a new document the browser may require a fresh gesture for audio.
  document.addEventListener("hw:film", ({ detail: dialog }) => {
    if (!(cues.checked && ctx?.state !== "running") && !(resume && audio.paused)) return;
    const sound = make("button", "film-sound", "♫ Resume sound");
    sound.type = "button";
    dialog.append(sound);
    sound.onclick = () => {
      unlock();
      if (resume && audio.paused) restart();
      sound.remove();
      dialog.querySelector("button").focus();
    };
    dialog.addEventListener("close", () => sound.remove(), { once: true });
  });
  function chime(kind) {
    if (!cues.checked || !ctx || ctx.state !== "running") return;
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
      (kind === "coins" ? [1380, 2090, 1800, 2230] : [523, 784, 1046]).forEach((v, i) =>
        bell(v, i * 0.104, 0.69, 0.043),
      );
  }
  document.addEventListener("pointerdown", unlock, true);
  document.addEventListener("keydown", unlock, true);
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
    if (e.target.closest(".vault-chest")) chime("coins");
    if (e.target.closest(".house-banner-slot,#watch-sort,#track-options input,#download-pass")) chime("bell");
  });
  // Portable local calendar invitation. Use exact instants so calendar apps convert IST correctly.
  all("[data-calendar]").forEach(
    (button) =>
      (button.onclick = () => {
        const stamp = (t) => new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
        const file = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//HackSphere//Hackwarts//EN",
          "BEGIN:VEVENT",
          "UID:hackwarts-2027-final@ipec",
          "DTSTAMP:" + stamp(Date.now()),
          "DTSTART:" + stamp(C.EVENT_START),
          "DTEND:" + stamp(C.EVENT_END),
          "SUMMARY:Hackwarts campus final (tentative)",
          "LOCATION:IPEC\\, Ghaziabad",
          "STATUS:TENTATIVE",
          "END:VEVENT",
          "END:VCALENDAR",
          "",
        ].join("\r\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
        a.download = "Hackwarts-final.ics";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 20000);
      }),
  );
  if ($("#campus-map"))
    $("#campus-map").onclick = () =>
      pop(
        "IPEC, Ghaziabad",
        `<p>Inderprastha Engineering College · Main Auditorium &amp; Labs</p><iframe title="Inderprastha Engineering College campus location" src="https://maps.google.com/maps?q=Inderprastha+Engineering+College+Ghaziabad&amp;output=embed" loading="lazy"></iframe><a class="ink-link" href="https://www.google.com/maps/dir/?api=1&amp;destination=Inderprastha+Engineering+College+Ghaziabad" target="_blank" rel="noopener">Directions in Google Maps ↗</a>`,
      );
  if ($(".hat-help"))
    $(".hat-help").onclick = () => {
      const d = pop(
        "Ask the Sorting Hat",
        '<p>What would you most like to build?</p><div class="ask-options"></div><p role="status"></p><button class="trim" hidden>Choose this track</button>',
      );
      const topics = [
        "A solution for a community problem",
        "A new design or digital experience",
        "An agent to automate a task",
        "An experiment with emerging technology",
      ];
      C.TRACKS.forEach((track, i) => {
        const button = make("button", "trim");
        button.textContent = topics[i];
        button.onclick = () => {
          d.querySelector("[role=status]").textContent =
            "The hat suggests " + track.name + " — " + track.desc + ".";
          const choose = d.querySelector("button[hidden],.choose-track");
          choose.classList.add("choose-track");
          choose.hidden = false;
          choose.textContent = "Choose " + track.name;
          choose.onclick = () => {
            d.close();
            all("#track-options input")[i].click();
            $("#watch-sort")?.click();
          };
        };
        d.querySelector(".ask-options").append(button);
      });
    };

  const book = $("#rules-modal");
  if (book) {
    const rules = [...book.querySelectorAll("li")],
      sheet = make("div", "pages");
    book.replaceChildren(sheet);
    const footer = make(
      "div",
      "page-controls",
      '<button class="ink-link">← Previous</button><span aria-live="polite"></span><button class="ink-link">Next →</button><button id="close-rules-modal" class="trim">Close</button>',
    );
    book.append(footer);
    const [prev, next, close] = footer.querySelectorAll("button");
    const chapters = [
      ["Who can enter", 0, 2],
      ["The brief", 2, 4],
      ["The campus final", 4, 5],
      ["Code of conduct", 5, 7],
    ];
    let spread = 0;
    function readBook(index) {
      spread = index;
      sheet.replaceChildren();
      chapters.slice(index * 2, index * 2 + 2).forEach(([heading, start, end], i) => {
        const leaf = make(
          "section",
          "leaf",
          '<div class="book-crest">✦</div><h3></h3><ol></ol><small></small>',
        );
        leaf.querySelector("h3").textContent = heading;
        leaf.querySelector("ol").append(...rules.slice(start, end));
        leaf.querySelector("small").textContent = "— " + (index * 2 + i + 1) + " —";
        sheet.append(leaf);
      });
      prev.disabled = index === 0;
      next.disabled = index === 1;
      footer.querySelector("span").textContent = index === 0 ? "Pages 1–2" : "Pages 3–4";
      turn(sheet.lastElementChild);
    }
    book.removeAttribute("aria-labelledby");
    book.setAttribute("aria-label", "Hackwarts rules and guidelines");
    const change = (n) => {
      if (n < 0 || n > 1) return;
      readBook(n);
      chime("paper");
      book.scrollTop = 0;
      (n ? prev : next).focus({ preventScroll: true });
    };
    prev.onclick = () => change(0);
    next.onclick = () => change(1);
    close.onclick = () => book.close();
    book.onkeydown = (e) => {
      if (e.key === "ArrowLeft") change(spread - 1);
      if (e.key === "ArrowRight") change(spread + 1);
    };
    $("#open-rules-modal").onclick = () => {
      book.showModal();
      readBook(0);
      next.focus({ preventScroll: true });
    };
  }

  if ($("#partnerships"))
    $("#partnerships").onclick = () => {
      const d = pop(
        "Partner with Hackwarts",
        '<p>Choose a package to ask HackSphere about availability and benefits.</p><div class="ask-options"></div>',
      );
      for (const [tier, amount] of [
        ["Gold", "$1,000"],
        ["Silver", "$700"],
        ["Bronze", "$300"],
        ["Custom", "Discuss a proposal"],
      ]) {
        const a = make("a", "trim");
        a.href = "about.html?partner=" + tier + "#contact";
        a.textContent = tier + " · " + amount + " →";
        d.querySelector(".ask-options").append(a);
      }
    };
  if ($("#c-topic")) {
    const tier = new URLSearchParams(location.search).get("partner");
    if (["Gold", "Silver", "Bronze", "Custom"].includes(tier)) {
      $("#c-topic").value = "Sponsorship Inquiry";
      $("#c-msg").value =
        "I’d like to discuss the " +
        tier +
        " sponsorship package for Hackwarts. Could you share availability and benefits?";
    }
  }
  const egg = $("#golden-egg");
  if (egg) {
    const note = egg.querySelector("p"),
      reveal = make("button", "egg-reveal", "Look inside →");
    const original = note.textContent;
    note.after(reveal);
    reveal.setAttribute("aria-expanded", "false");
    reveal.onclick = () => {
      const open = egg.classList.toggle("opened");
      reveal.setAttribute("aria-expanded", open);
      reveal.textContent = open ? "Seal egg" : "Look inside →";
      note.textContent = open
        ? C.CHALLENGE_ANNOUNCEMENT ||
          "The challenge is still sealed. Check back during the campus final for the brief."
        : original;
      chime("bell");
    };
  }
  const spread = $(".chronicle-spread");
  if (spread) {
    const h = spread.querySelector("h3"),
      p = spread.querySelector("p");
    const stories = [
      [h.textContent, p.textContent],
      [
        "Inside the online round",
        "Teams of three to five will present a problem and an early prototype. Judges will look for originality, feasibility and a clear reason to build it.",
      ],
      [
        "One day on campus",
        "Shortlisted teams will meet in Ghaziabad for the 24-hour final. The day ends with a live demonstration for industry judges.",
      ],
    ];
    const pager = make(
      "div",
      "chronicle-turn",
      '<button aria-label="Previous story">←</button><span></span><button aria-label="Next story">→</button>',
    );
    spread.querySelector("article").append(pager);
    let issue = 0;
    const figures = [...spread.querySelectorAll("figure")];
    function changeStory(n) {
      issue = (n + stories.length) % stories.length;
      h.textContent = stories[issue][0];
      p.textContent = stories[issue][1];
      pager.querySelector("span").textContent = "Story " + (issue + 1) + " of 3";
      figures.forEach((fig, i) => fig.classList.toggle("current-shot", i === issue));
      turn(spread.querySelector("article"));
    }
    pager.firstElementChild.onclick = () => changeStory(issue - 1);
    pager.lastElementChild.onclick = () => changeStory(issue + 1);
    spread.querySelector("article").setAttribute("aria-live", "polite");
    figures.forEach((fig, i) => {
      const frame = make("button", "press-photo");
      frame.type = "button";
      frame.setAttribute("aria-label", "Read story about " + fig.querySelector("figcaption").textContent);
      frame.append(fig.querySelector("img"));
      fig.prepend(frame);
      frame.onclick = () => changeStory(i);
    });
    changeStory(0);
    const roles = [
      "Connects the event with partners and handles sponsorship enquiries.",
      "Coordinates the venue, schedule and day-of logistics.",
      "Supports teams with technical resources and the build environment.",
      "Helps students connect, prepare and find information.",
    ];
    all(".role-gallery figure").forEach((fig, i) => {
      const caption = fig.querySelector("figcaption"),
        label = caption.textContent,
        button = make("button", "portrait");
      button.setAttribute("aria-label", "About " + label);
      button.append(fig.querySelector("img"));
      fig.prepend(button);
      button.onclick = () => {
        const d = pop(label, "<p></p>");
        d.querySelector("p").textContent = roles[i];
      };
    });
  }
  if ($(".home-hero")) {
    const hero = $(".home-hero");
    const moon = make("button", "moon-switch");
    moon.title = "Change the moonlight";
    moon.setAttribute("aria-label", moon.title);
    moon.setAttribute("aria-pressed", "false");
    hero.append(moon);
    const tower = make("button", "tower-door");
    tower.title = "Visit the Common Room";
    tower.setAttribute("aria-label", tower.title);
    hero.append(tower);
    tower.onclick = () => location.assign("dashboard.html");
    const setLight = (v) => {
      hero.classList.toggle("lumos", v);
      moon.setAttribute("aria-pressed", v);
      chime("bell");
    };
    moon.onclick = () => setLight(!hero.classList.contains("lumos"));
    let spell = "";
    document.addEventListener("keydown", (e) => {
      if (
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.key.length !== 1 ||
        e.target.matches("input,textarea,select") ||
        $("dialog[open]")
      )
        return;
      spell = (spell + e.key.toLowerCase()).slice(-5);
      if (spell === "lumos") setLight(true);
      else if (spell.endsWith("nox")) setLight(false);
    });
    function invite() {
      const d = make(
        "dialog",
        "invite",
        `<div class="mail"><div class="invite-paper"><img src="assets/img/masthead-crest.webp" alt=""><span>You’re invited to</span><strong>Hackwarts</strong><span>24 hours of magic &amp; code</span></div><div class="mail-front"></div><div class="mail-flap"></div><div class="mail-wax">H</div></div><button class="trim">Skip invitation</button>`,
      );
      d.setAttribute("aria-label", "Your invitation to Hackwarts");
      body.append(d);
      d.showModal();
      const finish = () => d.close();
      const timer = setTimeout(finish, 3850);
      d.querySelector("button").onclick = finish;
      d.onclose = () => {
        clearTimeout(timer);
        d.remove();
      };
      chime("paper");
    }
    if (on() && !pref("hw_invited") && !location.hash) {
      pref("hw_invited", "yes");
      invite();
    }
    const again = make("button", "ink-link repeat-invite", "Replay invitation");
    again.onclick = invite;
    $(".footer-meta-links").prepend(again);
  }
})();
