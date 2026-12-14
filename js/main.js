/* ==========================================================================
   HACKWARTS — INTERACTIVITY, SHARED SHELL, COUNTDOWN, REGISTRATION & MAGIC
   ========================================================================== */
window.HWPages.main = function (scope) {
  "use strict";

  var C = window.HW_CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var page = document.body.dataset.page || "home";
  var motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduced = motionPreference.matches;

  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
    } catch (e) { return null; }
  }

  /* ---------- 1. Global Layered Background Scene ---------- */
  var sceneHtml =
    '<div class="scene-bg" aria-hidden="true">' +
      '<div class="scene-layer scene-vignette"></div>' +
    '</div>' +
    '<canvas id="magic-3d-canvas" aria-hidden="true"></canvas>' +
    '<div id="embers" aria-hidden="true"></div>';
  document.body.insertAdjacentHTML("afterbegin", sceneHtml);

  /* ---------- 2. Sticky Header ---------- */
  var navItems = [
    ["index.html", "home", "Home"],
    ["about.html", "about", "About"],
    ["register.html", "register", "Registration"],
    ["event.html", "event", "Event Details"],
    ["dashboard.html", "room", "Common Room"]
  ];
  var ctaHtml = C.REG_OPEN
    ? '<a class="btn-primary header-cta" href="register.html">' + window.hwIco("quill") + ' Register Now</a>'
    : '<span class="btn-primary header-cta" aria-disabled="true">Registration Closed</span>';

  var headerEl = $("#site-header");
  if (headerEl) {
    headerEl.outerHTML =
      '<a class="skip-link" href="#main">Skip to main content</a>' +
      '<header class="site-header">' +
        '<div class="header-inner">' +
          '<a class="brand" href="index.html">' +
            '<img class="brand-crest" width="62" height="50" src="assets/img/masthead-crest.webp" alt="">' +
            '<span>' + (C.EVENT_NAME || "Hackwarts") + '</span>' +
          '</a>' +
          '<nav class="main-nav" aria-label="Main navigation">' +
            navItems.map(function (n) {
              return '<a href="' + n[0] + '"' + (n[1] === page ? ' aria-current="page"' : '') + '>' + n[2] + '</a>';
            }).join("") +
          '</nav>' +
          '<button class="sound-toggle" type="button" aria-expanded="false" aria-controls="music" title="Music and sound" aria-label="Music and sound">♫</button>' +
          ctaHtml +
        '</div>' +
      '</header>';
  }

  /* ---------- 3. Footer "Owl Post" ---------- */
  var discordHref = C.DISCORD || "about.html#contact";
  var discordLabel = C.DISCORD ? "Join our Discord" : "Send a message";
  var instaHref = C.INSTAGRAM || "tel:+91" + C.PHONE;
  var instaLabel = C.INSTAGRAM ? C.INSTAGRAM_HANDLE : "+91 " + C.PHONE;

  var footerEl = $("#site-footer");
  if (footerEl) {
    footerEl.outerHTML =
      '<footer class="site-footer">' +
        '<div class="wrap">' +
          '<div class="owl-post-sheet">' +
            '<div class="owl-brand">' +
              '<img class="post-owl" src="assets/img/messenger.webp" width="191" height="214" alt="Owl carrying a sealed letter">' +
              '<div><h3>Owl Post</h3><p>Get in touch with the Hackwarts team.</p></div>' +
            '</div>' +
            '<div class="owl-links">' +
              '<a class="owl-link" href="mailto:' + C.EMAIL + '">' + window.hwIco("mail") + '<span>' + C.EMAIL + '</span></a>' +
              '<a class="owl-link" href="' + discordHref + '">' + window.hwIco("chat") + '<span>' + discordLabel + '</span></a>' +
              '<a class="owl-link" href="' + instaHref + '">' + window.hwIco(C.INSTAGRAM ? "insta" : "phone") + '<span>' + instaLabel + '</span></a>' +
            '</div>' +
          '</div>' +
          '<div class="footer-meta">' +
            '<span>© 2026–2027 ' + (C.ORGANIZER || "HackSphere") + ' • ' + (C.COLLEGE || "IPEC Ghaziabad") + '</span>' +
            '<div class="footer-meta-links">' +
              '<a href="event.html#rules">Rules</a>' +
              '<a href="event.html#faq">FAQ</a>' +
              '<a href="about.html#contact">Contact</a><a href="privacy.html">Privacy</a>' +
              '<button id="fx-toggle" class="fx-btn" type="button" aria-pressed="true">Magic effects: on</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</footer>' +
      '<div id="wand-cursor" aria-hidden="true"></div>';
  }

  // The About page already includes the expanded Owl Post directory.
  if (page === "about") $(".owl-post-sheet").remove();

  /* ---------- 4. Floating Embers ---------- */
  var embersBox = $("#embers");
  if (embersBox && !reduced) {
    var isPhone = window.innerWidth <= 640;
    var count = isPhone ? 8 : 22;
    for (var i = 0; i < count; i++) {
      var e = document.createElement("span");
      e.className = "ember " + (i % 2 === 0 ? "blue" : "gold");
      var sz = 2.5 + (i % 4);
      e.style.width = sz + "px";
      e.style.height = sz + "px";
      e.style.left = ((i * 37) % 98) + "%";
      e.style.animationDuration = (9 + (i % 7) * 2) + "s";
      e.style.animationDelay = "-" + (i * 1.3) + "s";
      embersBox.appendChild(e);
    }
  }

  /* ---------- 5. Magic effects ---------- */
  // Start the canvas scenes unless the visitor opted out. Cursor and parallax
  // effects continue to follow the device's reduced-motion preference.
  function scenesEnabled() {
    return ls("hw_fx") !== "off";
  }
  var fxOn = scenesEnabled();
  var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var fxCallbacks = [];
  function applyFx() {
    document.body.classList.toggle("scene-motion", fxOn);
    document.body.classList.toggle("magic", fxOn && !reduced);
    document.body.classList.toggle("fine", !!fine);
    var btn = $("#fx-toggle");
    if (btn) {
      btn.textContent = fxOn ? "Animations on" : "Animations off";
      btn.setAttribute("aria-pressed", String(fxOn));
    }
    document.dispatchEvent(new CustomEvent("hackwarts:effects"));
    fxCallbacks.forEach(function (fn) { fn(fxOn && !reduced); });
  }
  function setEffects(on) {
    fxOn = on;
    ls("hw_fx", on ? "on" : "off");
    applyFx();
  }
  $("#fx-toggle").addEventListener("click", function () { setEffects(!fxOn); });
  function syncEffects() {
    fxOn = scenesEnabled();
    applyFx();
  }
  scope.listen(window, "storage", function (ev) {
    if (ev.key === "hw_fx" || ev.key === null) syncEffects();
  });
  scope.listen(window, "pageshow", function (ev) {
    if (ev.persisted) syncEffects();
  });
  scope.listen(motionPreference, "change", function () {
    reduced = motionPreference.matches;
    syncEffects();
  });
  applyFx();

  if (fine) {
    var wand = $("#wand-cursor");
    var lx = null, ly = null, acc = 0, leftFoot = true, marks = [], busy = false, pending = null;
    var footSvg = '<svg viewBox="0 0 10 18"><ellipse cx="5" cy="6" rx="4" ry="5.8"/><ellipse cx="5" cy="15" rx="2.8" ry="2.5"/></svg>';

    scope.listen(window, "pointermove", function (ev) {
      pending = ev;
      if (!busy) { busy = true; scope.frame(renderPointer); }
    }, { passive: true });
    function hideWand() {
      pending = null;
      lx = null;
      if (wand) wand.classList.remove("visible");
    }
    function nativePointer(ev) {
      return ev.pointerType === "touch" || !ev.target.closest ||
        ev.target.closest("input, textarea, select, [contenteditable], [disabled]");
    }
    scope.listen(document.documentElement, "pointerleave", hideWand);
    scope.listen(window, "blur", hideWand);
    scope.listen(document, "hackwarts:effects", hideWand);
    scope.listen(document, "visibilitychange", function () {
      marks.splice(0).forEach(function (m) { m.remove(); });
      lx = null;
    });
    scope.listen(window, "click", function (ev) {
      if (!ev.detail || nativePointer(ev) || !document.body.classList.contains("magic")) return;
      for (var k = 0; k < 6; k++) {
        var sp = document.createElement("span");
        sp.className = "spark-burst";
        sp.style.left = ev.clientX + "px";
        sp.style.top = ev.clientY + "px";
        var ang = (k * Math.PI * 2) / 6;
        sp.style.setProperty("--bx", Math.cos(ang) * 20 + "px");
        sp.style.setProperty("--by", Math.sin(ang) * 20 + "px");
        document.body.appendChild(sp);
        setTimeout(function (node) { node.remove(); }, 520, sp);
      }
    });

    function renderPointer() {
      busy = false;
      var ev = pending;
      if (!ev || !wand) return;
      if (nativePointer(ev) || !document.body.classList.contains("magic")) return hideWand();
      wand.style.transform = "translate3d(" + ev.clientX + "px," + ev.clientY + "px,0) translate(-50%,-50%)";
      wand.classList.add("visible");
      wand.classList.toggle("hot", !!ev.target.closest("a,button,label,summary,[role=button],.seal-trigger"));
      if (lx === null) { lx = ev.clientX; ly = ev.clientY; return; }
      var dx = ev.clientX - lx, dy = ev.clientY - ly, d = Math.hypot(dx, dy);
      lx = ev.clientX; ly = ev.clientY; acc += d;
      if (acc < 24) return;
      acc = 0;
      var a = Math.atan2(dy, dx), off = (leftFoot ? -1 : 1) * 7;
      leftFoot = !leftFoot;
      var wrap = document.createElement("div");
      wrap.innerHTML = footSvg;
      var m = wrap.firstChild;
      m.setAttribute("class", "fp-mark");
      m.setAttribute("aria-hidden", "true");
      m.style.left = (ev.clientX - 5 + Math.cos(a + 1.57) * off) + "px";
      m.style.top = (ev.clientY - 9 + Math.sin(a + 1.57) * off) + "px";
      m.style.transform = "rotate(" + (a * 57.3 + 90) + "deg)";
      document.body.appendChild(m);
      marks.push(m);
      scope.frame(function () { m.classList.add("fade"); });
      setTimeout(function () {
        m.remove();
        var idx = marks.indexOf(m);
        if (idx > -1) marks.splice(idx, 1);
      }, 1200);
      if (marks.length > 26) marks.shift().remove();
    }
  }

  /* ---------- 6. Live Countdown (Home & Event Details) ---------- */
  var cdContainers = $$("[data-countdown]");
  if (cdContainers.length) {
    var startMs = C.EVENT_START ? new Date(C.EVENT_START).getTime() : null;
    var endMs = C.EVENT_END ? new Date(C.EVENT_END).getTime() : null;

    function updateCountdowns() {
      var now = Date.now();
      cdContainers.forEach(function (box) {
        if (!startMs || isNaN(startMs)) {
          box.innerHTML = '<p class="cd-meta" style="font-size:14px;color:var(--ivory);">Date to be announced</p>';
          box._cdReady = false;
          return;
        }
        var diff = startMs - now;
        if (diff <= 0) {
          var msg = (endMs && now > endMs) ? "Event concluded" : "Hackwarts is live!";
          box.innerHTML = '<p style="font-family:var(--font-head);font-size:20px;color:var(--gold-highlight);margin:8px 0;">' + msg + '</p>';
          box._cdReady = false;
          return;
        }
        var sec = Math.floor(diff / 1000);
        var vals = [
          Math.floor(sec / 86400),
          Math.floor((sec % 86400) / 3600),
          Math.floor((sec % 3600) / 60),
          sec % 60
        ];
        var pad = function (n) { return (n < 10 ? "0" : "") + n; };
        if (!box._cdReady) {
          var units = ["Days", "Hours", "Minutes", "Seconds"];
          box.innerHTML =
            '<div class="cd-grid" role="timer" aria-label="Time remaining until Hackwarts">' +
            units.map(function (u) {
              return '<div class="cd-box"><span class="cd-num">--</span><span class="cd-unit">' + u + '</span></div>';
            }).join('<span class="cd-sep" aria-hidden="true">:</span>') +
            '</div>';
          box._cdBoxes = $$(".cd-box", box);
          box._cdNums = $$(".cd-num", box);
          box._cdPrev = [];
          box._cdReady = true;
        }
        vals.forEach(function (v, idx) {
          var str = pad(v);
          if (box._cdPrev[idx] !== str && box._cdNums[idx]) {
            box._cdNums[idx].textContent = str;
            if (box._cdPrev[idx] !== undefined && box._cdBoxes[idx] && !reduced) {
              var b = box._cdBoxes[idx];
              b.classList.remove("cd-tick");
              void b.offsetWidth;
              b.classList.add("cd-tick");
            }
            box._cdPrev[idx] = str;
          }
        });
      });
    }
    updateCountdowns();
    var countdownTimer = setInterval(updateCountdowns, 1000);
    scope.disposeWith(function () { clearInterval(countdownTimer); });
    scope.listen(document, "visibilitychange", function () { if (!document.hidden) updateCountdowns(); });
  }

  /* ---------- 7. FAQ Accordion (Keyboard Operable) ---------- */
  $$(".faq-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var expanded = btn.getAttribute("aria-expanded") === "true";
      var panel = document.getElementById(btn.getAttribute("aria-controls"));
      btn.setAttribute("aria-expanded", String(!expanded));
      var tog = btn.querySelector(".faq-toggle");
      if (tog) tog.textContent = expanded ? "+" : "−";
      if (panel) panel.hidden = expanded;
    });
  });

  /* ---------- 9. Event Details: Post-Registration Receipt & Goblet Entry ---------- */
  if (page === "event") {
    var rc = null;
    try { rc = JSON.parse(sessionStorage.getItem("hw_receipt")); } catch (e) {}
    if (rc) {
      var rPanel = $("#receipt-panel");
      if (rPanel) {
        rPanel.hidden = false;
        var refEl = $("#receipt-ref");
        if (refEl) refEl.textContent = rc.reference;
        var demoEl = $("#receipt-demo");
        if (demoEl && rc.demo) {
          demoEl.hidden = false;
          $("h3", rPanel).textContent = "Demo entry saved";
          var message = refEl.parentNode;
          message.replaceChildren("Demo reference ID: ", refEl);
        }
      }
      try {
        if (sessionStorage.getItem("hw_anim") === "1") {
          sessionStorage.removeItem("hw_anim");
          if (rPanel) rPanel.dataset.autoplay = "true";
        }
      } catch (e) { /* The receipt remains accessible without autoplay. */ }
    }
  }

  /* ---------- 10. About Contact Form (mailto fallback, honest delivery) ---------- */
  var cForm = $("#contact-form");
  if (cForm) {
    var postOptions = $("#post-options");
    var draft = $("#post-draft");
    var statusText = $("#contact-status");
    var copyAddress = $("#copy-address");
    var postTimer;
    scope.disposeWith(function () { clearTimeout(postTimer); });

    cForm.addEventListener("input", function () {
      postOptions.hidden = true;
      draft.removeAttribute("href");
    });
    copyAddress.onclick = async function () {
      try {
        await navigator.clipboard.writeText(C.EMAIL);
        copyAddress.textContent = "Copied!";
      } catch {
        statusText.textContent = "Select the address to copy it manually: " + C.EMAIL;
      }
    };
    cForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var fd = new FormData(cForm);
      var subj = encodeURIComponent("[Hackwarts] " + fd.get("topic") + " — " + fd.get("name"));
      var body = encodeURIComponent(fd.get("message") + "\n\nFrom: " + fd.get("name") + " (" + fd.get("email") + ")");
      draft.href = "mailto:" + C.EMAIL + "?subject=" + subj + "&body=" + body;
      postOptions.hidden = false;
      copyAddress.textContent = "Copy address";
      statusText.textContent = "Send the draft in your email app. If it didn’t open, try again or email " + C.EMAIL + ".";
      var button = $("button[type=submit]", cForm);
      var originalLabel = button.innerHTML;
      button.disabled = true;
      button.textContent = "Opening email…";
      cForm.setAttribute("aria-busy","true");
      var owl = $("#contact .post-owl");
      if (owl && document.body.classList.contains("magic")) {
        owl.animate([{transform:"rotate(0)"},{transform:"translateY(-7px) rotate(-3deg)"},{transform:"rotate(0)"}],{duration:550});
      }
      postTimer = setTimeout(function () {
        cForm.removeAttribute("aria-busy");
        button.disabled = false;
        button.innerHTML = originalLabel;
      }, 850);
      draft.click();
    });
  }


  /* ---------- 11. Registration: Sealed Envelope + 3-Step Form ---------- */
  var regForm = $("#reg-form");
  if (regForm) {
    if (!C.API_URL && C.REG_OPEN) {
      $(".invitation-heading").insertAdjacentHTML("afterend", '<p class="reg-preview-note">Demo registration • Use sample details. Entries stay in this browser.</p>');
    }
    var formWrap = $("#reg-form-wrap");
    var steps = $$(".reg-step", regForm);
    var chips = $$(".progress-chips li");
    var errBox = $("#reg-errors");
    var subBtn = $("#reg-submit");
    var cur = 0;

    if (!C.REG_OPEN) {
      var progress = $(".progress-chips");
      if (progress) progress.hidden = true;
      if (formWrap) {
        formWrap.hidden = false;
        formWrap.innerHTML = '<h3>Registration Closed</h3><p>Entries are currently closed. Visit <a href="event.html" style="color:var(--burgundy);text-decoration:underline;">Event Details</a> or email ' + C.EMAIL + '.</p>';
      }
    } else {
      if (fxOn && !reduced) formWrap.classList.add("invitation-opening");

      // Populate Team Size (3-5 from config) & Tracks
      var sizeSel = $("#team-size");
      if (sizeSel) {
        sizeSel.innerHTML = "";
        for (var s = (C.MIN_TEAM || 3); s <= (C.MAX_TEAM || 5); s++) {
          var opt = document.createElement("option");
          opt.value = String(s);
          opt.textContent = s + " Members";
          sizeSel.appendChild(opt);
        }
      }
      var trackOptions = $("#track-options");
      if (trackOptions && C.TRACKS) {
        C.TRACKS.forEach(function (track, index) {
          var label = document.createElement("label");
          var radio = document.createElement("input");
          radio.type = "radio";
          radio.name = "track";
          radio.value = track.name;
          radio.required = true;
          radio.checked = index === 0;
          var banner = document.createElement("img");
          banner.src = "assets/img/banner-" + track.id + ".webp";
          banner.alt = "";
          var title = document.createElement("strong");
          title.textContent = track.name;
          var description = document.createElement("span");
          description.textContent = track.desc;
          label.append(radio, banner, title, description);
          trackOptions.appendChild(label);
        });
      }

      var memBox = $("#team-members-box");
      function renderMembers() {
        if (!memBox || !sizeSel) return;
        var count = parseInt(sizeSel.value, 10) || 3;
        var members = new FormData(regForm);
        memBox.replaceChildren();
        for (var m = 2; m <= count; m++) {
          memBox.insertAdjacentHTML("beforeend",
            '<div class="form-grid" style="margin-top:10px;">' +
              '<div class="field"><label for="m' + m + 'n">Member ' + m + ' Full Name *</label><input id="m' + m + 'n" name="m' + m + 'n" required></div>' +
              '<div class="field"><label for="m' + m + 'e">Member ' + m + ' Email *</label><input id="m' + m + 'e" name="m' + m + 'e" type="email" required></div>' +
            '</div>');
        }
        $$("input", memBox).forEach(function (input) {
          input.value = members.get(input.name) || "";
        });
      }
      if (sizeSel) { sizeSel.addEventListener("change", renderMembers); renderMembers(); }

      function showStep(n, moveFocus) {
        cur = n;
        steps.forEach(function (st, idx) { st.hidden = idx !== n; });
        chips.forEach(function (ch, idx) {
          if (idx === n) ch.setAttribute("aria-current", "step");
          else ch.removeAttribute("aria-current");
        });
        if (errBox) errBox.hidden = true;
        if (n === 2) buildReview();
        if (moveFocus) {
          var legend = $("legend", steps[n]);
          legend.tabIndex = -1;
          legend.focus();
        }
      }

      function validateStep(n) {
        var bad = [];
        $$("input,select,textarea", steps[n]).forEach(function (el) {
          var prev = el.parentNode.querySelector(".field-err");
          if (prev) prev.remove();
          el.removeAttribute("aria-invalid");
          if (!el.checkValidity()) {
            el.setAttribute("aria-invalid", "true");
            var msg = document.createElement("span");
            msg.className = "field-err";
            msg.textContent = el.validationMessage;
            el.parentNode.appendChild(msg);
            bad.push(el);
          }
        });
        if (bad.length && errBox) {
          errBox.hidden = false;
          errBox.innerHTML = "<strong>Please fix " + bad.length + " required field" + (bad.length > 1 ? "s" : "") + " before continuing.</strong>";
          bad[0].focus();
        }
        return bad.length === 0;
      }

      function collectData() {
        var fd = new FormData(regForm), obj = {};
        fd.forEach(function (v, k) { obj[k] = v; });
        return obj;
      }

      function buildReview() {
        var d = collectData();
        var dl = $("#review-list");
        if (!dl) return;
        var rows = [
          ["Leader Name", d.name],
          ["Email", d.email],
          ["College", d.college],
          ["Course & Year", d.course + " — Year " + d.year],
          ["Team Name", d.team + " (" + d.size + " members)"],
          ["Preferred House / Track", d.track]
        ];
        for (var m = 2; m <= parseInt(d.size, 10); m++) {
          rows.push(["Member " + m, (d["m" + m + "n"] || "") + " (" + (d["m" + m + "e"] || "") + ")"]);
        }
        dl.replaceChildren();
        rows.forEach(function (row) {
          var term = document.createElement("dt");
          var value = document.createElement("dd");
          term.textContent = row[0];
          value.textContent = row[1];
          dl.append(term, value);
        });
      }

      $$("[data-next]", regForm).forEach(function (b) {
        b.addEventListener("click", function () { if (validateStep(cur)) showStep(cur + 1, true); });
      });
      $$("[data-back]", regForm).forEach(function (b) {
        b.addEventListener("click", function () { showStep(cur - 1, true); });
      });
      showStep(0);

      var clientToken = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now());
      var submitted = false;
      regForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (submitted || cur !== 2 || !validateStep(2)) return;
        submitted = true;
        chips[2].removeAttribute("aria-current");
        chips[3].setAttribute("aria-current", "step");
        subBtn.disabled = true;
        subBtn.textContent = "Submitting Entry to the Goblet...";
        var payload = collectData();
        payload.clientToken = clientToken;
        function finish(res) {
          sessionStorage.setItem("hw_receipt", JSON.stringify({ reference: res.reference, demo: res.demo, team: payload.team, track: payload.track }));
          sessionStorage.setItem("hw_anim", "1");
          if (!scope.signal.aborted) HWPages.navigate("event.html");
        }
        function fail(err) {
          submitted = false;
          chips[3].removeAttribute("aria-current");
          chips[2].setAttribute("aria-current", "step");
          subBtn.disabled = false;
          subBtn.textContent = "Submit Entry to the Goblet";
          if (errBox) {
            errBox.hidden = false;
            errBox.textContent = "Submission failed (" + (err && err.message ? err.message : "network error") + "). Please try again or email " + C.EMAIL + ".";
          }
        }
        if (C.API_URL && window.fetch) {
          fetch(C.API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          }).then(function (r) {
            if (!r.ok) throw new Error("Server returned " + r.status);
            return r.json();
          }).then(function (j) {
            finish({ reference: j.reference, demo: false });
          }).catch(fail);
        } else {
          setTimeout(function () {
            try {
              var ref = "HW-" + Math.random().toString(36).slice(2, 8).toUpperCase();
              var list = JSON.parse(localStorage.getItem("hw_demo_entries") || "[]");
              list.push({ reference: ref, at: new Date().toISOString(), data: payload });
              localStorage.setItem("hw_demo_entries", JSON.stringify(list));
              finish({ reference: ref, demo: true });
            } catch (error) {
              fail(new Error("Demo storage unavailable. Allow browser storage to save a test entry"));
            }
          }, 550);
        }
      });
    }
  }

  /* ---------- 12. 3D Depth Engine: Card Tilt, Parallax & Volumetric Particle Field ---------- */
  (function init3DEngine() {
    if (reduced) return;

    var tiltSelectors = [
      ".feature-card", ".stat-card", ".portrait-card",
      ".countdown-frame", ".col-tracks", ".col-faq", ".col-egg",
      "#stages", "#rules", "#prizes", "#sponsors", ".reg-side .dark-panel"
    ];
    var tiltCards = $$(tiltSelectors.join(","));

    function resetCard(card) {
      card.classList.remove("is-tilting");
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
      card.style.setProperty("--tz", "0px");
    }

    if (fine) {
      tiltCards.forEach(function (card) {
        card.classList.add("tilt-3d");
        if (!card.querySelector(":scope > .hw-glare")) {
          var glare = document.createElement("span");
          glare.className = "hw-glare";
          glare.setAttribute("aria-hidden", "true");
          card.appendChild(glare);
        }

        card.addEventListener("pointermove", function (ev) {
          if (!fxOn || reduced) return;
          var rect = card.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          var nx = (ev.clientX - rect.left) / rect.width - 0.5;
          var ny = (ev.clientY - rect.top) / rect.height - 0.5;
          var maxDeg = rect.width > 520 ? 3.5 : 7.5;
          card.classList.add("is-tilting");
          card.style.setProperty("--rx", (-ny * maxDeg * 2).toFixed(2) + "deg");
          card.style.setProperty("--ry", (nx * maxDeg * 2).toFixed(2) + "deg");
          card.style.setProperty("--tz", rect.width > 520 ? "6px" : "12px");
          card.style.setProperty("--mx", ((nx + 0.5) * 100).toFixed(1) + "%");
          card.style.setProperty("--my", ((ny + 0.5) * 100).toFixed(1) + "%");
        });

        card.addEventListener("pointerleave", function () {
          resetCard(card);
        });
      });
    }

    /* Multi-plane 3D Background Parallax + Hero Goblet Depth */
    var heroCenter = $(".hero-center");
    var homeHeroInner = $(".home-hero-inner");
    var targetX = 0, targetY = 0, curX = 0, curY = 0;

    if (fine) {
      scope.listen(window, "pointermove", function (ev) {
        targetX = (ev.clientX / (window.innerWidth || 1) - 0.5) * 2;
        targetY = (ev.clientY / (window.innerHeight || 1) - 0.5) * 2;
      }, { passive: true });
      scope.listen(window, "pointerleave", function () {
        targetX = 0;
        targetY = 0;
      });
    }

    /* 3D Volumetric Particle Starfield & Rotating Arcane Astrolabe Canvas */
    var canvas = $("#magic-3d-canvas");
    var ctx = canvas ? canvas.getContext("2d") : null;
    var cw = 0, ch = 0, dpr = 1;
    var particles = [];
    var pCount = window.innerWidth <= 640 ? 28 : 68;

    function seedParticles() {
      particles = [];
      for (var i = 0; i < pCount; i++) {
        particles.push({
          x: (Math.random() - 0.5) * 2.2,
          y: (Math.random() - 0.5) * 2.2,
          z: 0.2 + Math.random() * 1.4,
          vz: 0.0018 + Math.random() * 0.0024,
          size: 1.2 + Math.random() * 2.1,
          blue: i % 3 === 0
        });
      }
    }

    function resizeCanvas() {
      if (!canvas) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cw = window.innerWidth || 1280;
      ch = window.innerHeight || 720;
      canvas.width = Math.floor(cw * dpr);
      canvas.height = Math.floor(ch * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    if (canvas && ctx) {
      resizeCanvas();
      seedParticles();
      scope.listen(window, "resize", resizeCanvas);
    }

    function draw3DScene(time, active) {
      if (!ctx || !cw || !ch) return;
      ctx.clearRect(0, 0, cw, ch);

      var cx = cw * 0.5 + curX * 26;
      var cy = ch * 0.45 + curY * 18;
      var fov = Math.min(cw, ch) * 0.72;
      var scrollShift = (window.scrollY || 0) * 0.00045;

      // Subtle 3D projected arcane astrolabe rings behind the hero
      if (window.scrollY < ch * 1.1) {
        var ringY = ch * 0.34 - (window.scrollY || 0) * 0.28;
        var tiltX = 0.62 + curY * 0.14;
        var yaw = curX * 0.25;
        var radii = [Math.min(cw, ch) * 0.26, Math.min(cw, ch) * 0.34];
        radii.forEach(function (rad, idx) {
          var rot = time * (idx === 0 ? 0.00022 : -0.00016);
          ctx.save();
          ctx.translate(cw * 0.5 + curX * (idx === 0 ? 14 : 22), ringY + curY * 12);
          ctx.rotate(yaw * (idx === 0 ? 0.6 : -0.4));
          ctx.scale(1, tiltX);
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.strokeStyle = idx === 0 ? "rgba(118, 217, 245, 0.11)" : "rgba(201, 164, 92, 0.11)";
          ctx.lineWidth = idx === 0 ? 1.2 : 1;
          if (idx === 1) ctx.setLineDash([6, 12]);
          ctx.stroke();
          ctx.setLineDash([]);
          for (var n = 0; n < 8; n++) {
            var a = rot + (n * Math.PI) / 4;
            var rx = Math.cos(a) * rad;
            var ry = Math.sin(a) * rad;
            ctx.beginPath();
            ctx.arc(rx, ry, idx === 0 ? 2 : 1.6, 0, Math.PI * 2);
            ctx.fillStyle = idx === 0 ? "rgba(118, 217, 245, 0.35)" : "rgba(248, 227, 166, 0.32)";
            ctx.fill();
          }
          ctx.restore();
        });
      }

      // 3D Starfield / Arcane Particles
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        if (active) {
          p.z -= p.vz;
          if (p.z <= 0.12) {
            p.z = 1.55;
            p.x = (Math.random() - 0.5) * 2.2;
            p.y = (Math.random() - 0.5) * 2.2;
          }
        }
        var py = ((((p.y - scrollShift + 1.1) % 2.2) + 2.2) % 2.2) - 1.1;
        var scale = fov / (p.z * 700 + 220);
        var sx = cx + p.x * fov * scale;
        var sy = cy + py * fov * scale;
        if (sx < -20 || sx > cw + 20 || sy < -20 || sy > ch + 20) continue;

        var alpha = Math.max(0.08, Math.min(0.85, (1.6 - p.z) * 0.6));
        var r = Math.max(0.7, p.size * scale * 1.4);
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fillStyle = p.blue
          ? "rgba(118, 217, 245, " + alpha.toFixed(2) + ")"
          : "rgba(248, 227, 166, " + alpha.toFixed(2) + ")";
        ctx.fill();
      }
    }

    var rafId = null;
    function frame(time) {
      rafId = null;
      if (document.hidden) return;
      var active = fxOn && !reduced;

      curX += (targetX - curX) * 0.08;
      curY += (targetY - curY) * 0.08;

      if (active && fine) {
        if (heroCenter) {
          heroCenter.style.transform =
            "rotateX(" + (-curY * 4.5).toFixed(2) + "deg) rotateY(" + (curX * 5.5).toFixed(2) + "deg)";
        }
        if (homeHeroInner) {
          homeHeroInner.style.transform =
            "rotateX(" + (-curY * 2.2).toFixed(2) + "deg) rotateY(" + (curX * 2.8).toFixed(2) + "deg)";
        }
      }

      draw3DScene(time || 0, active);

      if (active) {
        rafId = scope.frame(frame);
      }
    }

    function startLoop() {
      if (!rafId && !document.hidden) {
        rafId = scope.frame(frame);
      }
    }

    fxCallbacks.push(function (enabled) {
      if (!enabled) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        tiltCards.forEach(resetCard);
        if (heroCenter) heroCenter.style.transform = "";
        if (homeHeroInner) homeHeroInner.style.transform = "";
        draw3DScene(0, false);
      } else {
        startLoop();
      }
    });

    scope.listen(document, "visibilitychange", function () {
      if (!document.hidden && fxOn && !reduced) startLoop();
    });

    if (fxOn) startLoop();
    else draw3DScene(0, false);
  })();

  /* ---------- 14. Home Marauder's Map Step-by-Step Footprints Reveal ---------- */
  var mapBand = $("#home-map-band");
  if (page === "home" && mapBand) {
    var revealMap = function () { mapBand.classList.add("is-revealed"); };
    if (reduced || !("IntersectionObserver" in window)) {
      revealMap();
    } else {
      var io = new IntersectionObserver(function (entries) {
        if (entries[0] && entries[0].isIntersecting) {
          revealMap();
          io.disconnect();
        }
      }, { threshold: 0.08 });
      scope.observe(io).observe(mapBand);
    }
  }
};
