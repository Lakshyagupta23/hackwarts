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
    '</div>';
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
          (page === "register" ? "" : ctaHtml) +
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
      '</footer>';
  }

  // The About page already includes the expanded Owl Post directory.
  if (page === "about") $(".owl-post-sheet").remove();

  /* ---------- 4. Animation preferences and mouse trail ---------- */
  function scenesEnabled() {
    return ls("hw_fx") !== "off";
  }
  var fxOn = scenesEnabled();
  function applyFx() {
    document.body.classList.toggle("scene-motion", fxOn);
    document.body.classList.toggle("magic", fxOn && !reduced);
    var btn = $("#fx-toggle");
    if (btn) {
      btn.textContent = fxOn ? "Animations on" : "Animations off";
      btn.setAttribute("aria-pressed", String(fxOn));
    }
    document.dispatchEvent(new CustomEvent("hackwarts:effects"));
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

  // The wand is a real foreground element, including inside native modal dialogs.
  // Leave the OS pointer in place until the SVG is ready and a mouse has moved.
  var layer = document.createElement("span");
  layer.id = "wand-layer";
  layer.setAttribute("aria-hidden", "true");
  var wand = new Image();
  wand.id = "wand-cursor";
  wand.alt = "";
  wand.src = "assets/img/wand-cursor.svg?v=elder1";
  layer.append(wand);
  var last = null, traveled = 0, side = 1;
  var stride = 23, stepLife = 1800;
  layer.style.setProperty("--step-life", stepLife + "ms");
  function clearTrail() {
    last = null;
    traveled = stride / 2;
    while (layer.firstChild !== wand) layer.firstChild.remove();
  }
  function hideWand() {
    document.body.classList.remove("wand-active");
    clearTrail();
    layer.remove();
  }
  function footprint(x, y, angle) {
    var print = document.createElement("span");
    print.className = "fp-mark";
    side *= -1;
    print.style.transform = "translate3d(" + x + "px," + y + "px,0) rotate(" +
      (angle + Math.PI / 2) + "rad) translateX(" + side * 6 + "px) scaleX(" + side + ")";
    if (layer.childElementCount > (reduced ? 8 : 13)) layer.firstChild.remove();
    layer.insertBefore(print, wand);
    // Stationary prints also expire when CSS animations are disabled.
    setTimeout(function () { print.remove(); }, stepLife);
  }
  function followMouse(ev) {
    if (!fxOn || ev.pointerType !== "mouse" || !wand.naturalWidth ||
        ev.target.closest("input,textarea,select,[contenteditable],[disabled]")) {
      hideWand();
      return;
    }
    var root = ev.target.closest("dialog[open]") || document.body;
    if (layer.parentNode !== root) {
      clearTrail();
      root.append(layer);
    }
    var x = ev.clientX, y = ev.clientY;
    wand.style.transform = "translate3d(" + (x - 6) + "px," + (y - 6) + "px,0)";
    wand.classList.toggle("hot", !!ev.target.closest("a,button,label,summary,[role=button]"));
    if (!document.body.classList.contains("wand-active")) document.body.classList.add("wand-active");

    // Interpolate long movements so each stride is independent of mouse polling rate.
    if (last) {
      var dx = x - last.x, dy = y - last.y;
      var distance = Math.hypot(dx, dy);
      var angle = Math.atan2(dy, dx);
      for (var d = stride - traveled; d <= distance; d += stride) {
        footprint(last.x + dx * d / distance, last.y + dy * d / distance, angle);
      }
      traveled = (traveled + distance) % stride;
    }
    last = { x: x, y: y };
  }
  scope.listen(document, "pointermove", followMouse, { capture: true, passive: true });
  scope.listen(document, "pointerover", followMouse, { capture: true, passive: true });
  scope.listen(document, "pointerdown", function (ev) {
    if (ev.pointerType !== "mouse") hideWand();
  }, { capture: true });
  scope.listen(document, "keydown", hideWand);
  scope.listen(document, "focusin", function (ev) {
    if (ev.target.closest("dialog[open]") && !ev.target.closest("dialog").contains(layer)) hideWand();
  });
  scope.listen(document, "close", hideWand, { capture: true });
  scope.listen(document.documentElement, "pointerleave", hideWand);
  scope.listen(window, "blur", hideWand);
  scope.listen(document, "visibilitychange", hideWand);
  scope.listen(document, "hackwarts:effects", hideWand);
  scope.disposeWith(hideWand);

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
};
