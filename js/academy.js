window.HWPages.academy = function (scope) {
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
      '<h2 id="pop-title"></h2>' +
        markup +
        '<form method="dialog"><button class="trim">Close</button></form>',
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
  const { chime } = HWSound;
  // Portable local calendar invitation. Use exact instants so calendar apps convert IST correctly.
  if (!C.EVENT_START || !C.EVENT_END) all("[data-calendar]").forEach((button) => button.hidden = true);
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

  const summary = $("#track-summary");
  if (summary) {
    const options = $("#track-options");
    function confirmTrack() {
      const selection = options.querySelector("input:checked")?.value;
      const track = C.TRACKS.find((item) => item.name === selection);
      if (!track) return;
      summary.hidden = false;
      summary.dataset.house = track.house;
      summary.querySelector("img").src = "assets/img/banner-" + track.id + ".webp";
      summary.querySelector("strong").textContent = "Selected track · " + track.name;
      summary.querySelector("p").textContent = "Project idea: " + track.example;
    }
    options.addEventListener("change", confirmTrack);
    confirmTrack();
  }

  const route = $("#journey .journey-nodes");
  if (route) {
    const nodes = [...route.querySelectorAll(".j-node")];
    const stamp = make("span", "journey-stamp");
    // Dates without a published time mark a calendar day in IST. Do not infer
    // the judging or announcement time from the end of the build round.
    function markPhase() {
      const now = Date.now();
      const start = Date.parse(C.REG_START);
      const deadline = Date.parse(C.REG_DEADLINE);
      const results = Date.parse(C.ROUND1_RESULT_DAY);
      const final = Date.parse(C.EVENT_START);
      let index = -1,
        label = "";
      if (now >= Date.parse(C.WINNERS_AT)) [index, label] = [5, "Results"];
      else if (now >= Date.parse(C.JUDGING_START)) [index, label] = [4, "Judging"];
      else if (now >= Date.parse(C.EVENT_END)) [index, label] = [C.JUDGING_START ? 4 : -1, "Up next"];
      else if (now >= final) [index, label] = [3, "Underway"];
      else if (now >= results + 86400000) [index, label] = [3, "Up next"];
      else if (now >= results) [index, label] = [2, "Today"];
      else if (now >= deadline) [index, label] = [1, "Closed"];
      else if (now >= start) [index, label] = [0, "Open now"];
      else if (now < start) [index, label] = [0, "Up next"];
      if (!nodes[index] && !stamp.isConnected) return;
      if (stamp.parentElement === nodes[index]?.lastElementChild && stamp.textContent === label) return;
      stamp.remove();
      for (const item of nodes) {
        item.classList.remove("highlight");
        item.removeAttribute("aria-current");
      }
      if (!nodes[index]) return;
      const active = nodes[index];
      active.classList.add("highlight");
      if (label !== "Up next") active.setAttribute("aria-current", "step");
      stamp.textContent = label;
      active.lastElementChild.append(stamp);
    }
    markPhase();
    const timer = setInterval(markPhase, 15000);
    scope.disposeWith(() => clearInterval(timer));
    scope.listen(document, "visibilitychange", markPhase);

    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "journey-ink");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("pathLength", "1");
    svg.append(path);
    route.prepend(svg);
    function plot() {
      const points = nodes.map((node) => {
        const icon = node.querySelector(".j-icon");
        return [
          node.offsetLeft + icon.offsetLeft + icon.offsetWidth / 2,
          node.offsetTop + icon.offsetTop + icon.offsetHeight / 2,
        ];
      });
      const vertical = points[1][1] > points[0][1] + 30;
      let d = "M" + points[0];
      for (let i = 1; i < points.length; i++) {
        const [x, y] = points[i - 1],
          [X, Y] = points[i];
        const bend = (i % 2 ? 1 : -1) * (vertical ? 6 : 14);
        d += vertical ? ` Q${x + bend} ${(y + Y) / 2} ${X} ${Y}` : ` Q${(x + X) / 2} ${y + bend} ${X} ${Y}`;
      }
      path.setAttribute("d", d);
    }
    plot();
    scope.observe(new ResizeObserver(plot)).observe(route);
    const reveal = scope.observe(
      new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          route.classList.add("ink-drawn");
          reveal.disconnect();
        },
        { threshold: 0.15 },
      ),
    );
    reveal.observe(route);
  }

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
    tower.title = "Look across the lake";
    tower.setAttribute("aria-haspopup", "dialog");
    tower.setAttribute("aria-label", tower.title);
    hero.append(tower);
    tower.hidden = true;
    const light = make("button", "light-switch", "<span aria-hidden='true'>☀</span><span>Lumos</span>");
    light.type = "button";
    light.title = "Lumos";
    light.setAttribute("aria-label", "Lumos — switch to daylight");
    $(".sound-toggle").before(light);
    light.onclick = () => moon.click();
    const setLight = (v) => {
      hero.classList.toggle("lumos", v);
      moon.setAttribute("aria-pressed", v);
      light.firstElementChild.textContent = v ? "☾" : "☀";
      light.lastElementChild.textContent = light.title = v ? "Nox" : "Lumos";
      light.setAttribute("aria-label", v ? "Nox — switch to moonlight" : "Lumos — switch to daylight");
      chime("bell");
    };
    moon.onclick = () => setLight(!hero.classList.contains("lumos"));
    let spell = "";
    scope.listen(document, "keydown", (e) => {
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
      scope.disposeWith(() => clearTimeout(timer));
      d.querySelector("button").onclick = finish;
      d.onclose = () => {
        clearTimeout(timer);
        d.remove();
      };
      chime("paper");
    }
    if (on() && !matchMedia("(prefers-reduced-motion: reduce)").matches && !pref("hw_invited") && !location.hash) {
      pref("hw_invited", "yes");
      invite();
    }
    const again = make("button", "ink-link repeat-invite", "Replay invitation");
    again.onclick = invite;
    $(".footer-meta-links").prepend(again);
  }
};
