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
  $$("[data-event-label]").forEach(function (el) {
    el.textContent = C.labels[el.dataset.eventLabel];
  });
  var ctaHtml = '<a class="btn-primary header-cta" href="register.html">' + window.hwIco("quill") +
    '<span class="cta-label"></span></a>';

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
          (page === "home" || page === "register" || page === "privacy" || page === "lost" ?
          '<div class="owl-post-sheet">' +
            '<div class="owl-brand">' +
              '<picture><source type="image/avif" srcset="assets/img/owl-small.avif" width="236" height="299"><img class="post-owl" loading="lazy" fetchpriority="low" src="assets/img/messenger.webp" width="236" height="299" alt="Owl carrying a sealed letter"></picture>' +
              '<div><h3>Owl Post</h3><p>' + C.CONTACT_NAME + ' · <a href="tel:+91' + C.PHONE + '">+91 ' + C.PHONE + '</a></p></div>' +
            '</div>' +
            '<div class="owl-links">' +
              '<a class="owl-link" href="mailto:' + C.EMAIL + '">' + window.hwIco("mail") + '<span>' + C.EMAIL + '</span></a>' +
              '<a class="owl-link" href="' + discordHref + '">' + window.hwIco("chat") + '<span>' + discordLabel + '</span></a>' +
              '<a class="owl-link" href="' + instaHref + '"' + (C.INSTAGRAM ? ' target="_blank" rel="noopener"' : '') + '>' + window.hwIco(C.INSTAGRAM ? "insta" : "phone") + '<span>' + instaLabel + '</span></a>' +
            '</div>' +
          '</div>' : '') +
          '<div class="footer-meta">' +
            '<span>© 2026–2027 ' + (C.ORGANIZER || "HackSphere") + ' • ' + (C.COLLEGE || "IPEC Ghaziabad") + '</span>' +
            '<div class="footer-meta-links">' +
              '<button type="button" class="replay-intro" aria-haspopup="dialog">' +
                '<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
                  '<path d="M3 8a7.3 7.3 0 1 1 .9 6M3 3v5h5"/></svg>Replay intro</button>' +
              '<a href="event.html#rules">Rules</a>' +
              '<a href="event.html#faq">FAQ</a>' +
              '<a href="about.html#contact">Contact</a><a href="privacy.html">Privacy</a><a href="admin.html">Admin</a>' +
              '<button id="fx-toggle" class="fx-btn" type="button" aria-pressed="true">Magic effects: on</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</footer>';
    $(".replay-intro").onclick = window.replayNightfall;
  }

  $$("[data-contact-name]").forEach(function (el) { el.textContent = C.CONTACT_NAME; });
  $$("[data-contact-phone]").forEach(function (el) {
    el.textContent = "+91 " + C.PHONE;
    el.href = "tel:+91" + C.PHONE;
  });
  $$("[data-contact-email]").forEach(function (el) {
    if (!C.EMAIL) return;
    el.textContent = C.EMAIL;
    if (el.tagName === "A") el.href = "mailto:" + C.EMAIL;
  });

  // Keep the demo available before the proposed opening. A configured live
  // endpoint must also be inside the entry window at the instant of submit.
  var regLinks = $$(".header-cta, main a.btn-primary[href='register.html']");
  var lastAvailability;
  function updateAvailability() {
    var state = C.schedule();
    var availability = state.phase + '/' + state.available + '/' + Boolean(C.API_URL);
    if (lastAvailability === availability) return;
    lastAvailability = availability;
    var caption = state.available ? (C.API_URL ? "Register now" : "Preview registration")
      : state.phase === "upcoming" && C.REG_OPEN ? "Opens " + C.labels.opening : "Registration closed";
    regLinks.forEach(function (link) {
      if (state.available || C.HOSTED) {
        link.href = "register.html";
        link.removeAttribute("aria-disabled");
      } else {
        link.removeAttribute("href");
        link.setAttribute("aria-disabled", "true");
      }
      var label = $(".cta-label", link);
      if (label) {
        label.textContent = caption;
        link.setAttribute("aria-label", caption);
      } else link.lastChild.textContent = " " + caption + (state.available ? " →" : "");
    });
    if ($("#reg-form-wrap")) {
      const showForm=state.available && (!C.HOSTED || scope.accountReady);
      $("#reg-form-wrap").hidden = $(".progress-chips").hidden = !showForm;
      $("#reg-unavailable").hidden = showForm;
      $("#reg-unavailable").textContent = C.HOSTED ?
        (C.eventError?"Unable to check registration. Please try again shortly.":
          state.available?"Verify your email to register a team.":
          state.phase==="upcoming"?"Registration opens "+C.labels.opening:
          state.phase==="open"?"Registration is paused":"Registration has closed")
        :caption+". See Event Details for the schedule.";
      $("#registration-guide").hidden=!C.HOSTED||showForm;
    }
  }
  if(C.HOSTED){
    const refresh=()=>{
      $$("[data-event-label]").forEach(el=>{el.textContent=C.labels[el.dataset.eventLabel];});
      lastAvailability=null;updateAvailability();
    };
    scope.listen(window,"hw-event-ready",refresh);
    scope.listen(window,"hw-session-ready",refresh);
    scope.listen(document,"visibilitychange",()=>{if(!document.hidden)C.syncEvent();});
    if(page==="register"){
      const poll=setInterval(()=>{if(!document.hidden)C.syncEvent();},60000);
      scope.disposeWith(()=>clearInterval(poll));
    }
  }
  updateAvailability();
  if (C.API_URL) {
    var availabilityTimer = setInterval(updateAvailability, 15000);
    scope.disposeWith(function () { clearInterval(availabilityTimer); });
  }
  scope.listen(document, "visibilitychange", updateAvailability);

  /* ---------- 4. Animation preferences and wand cursor ---------- */
  function scenesEnabled() {
    return (ls("hw_fx") ?? (reduced ? "off" : "on")) === "on";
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
  function hideWand() {
    document.body.classList.remove("wand-active");
    layer.remove();
  }
  function followMouse(ev) {
    if (!fxOn || ev.pointerType !== "mouse" || !wand.naturalWidth ||
        ev.target.closest("input,textarea,select,[contenteditable],[disabled]")) {
      hideWand();
      return;
    }
    var root = ev.target.closest("dialog[open]") || document.body;
    if (layer.parentNode !== root) root.append(layer);
    var x = ev.clientX, y = ev.clientY;
    wand.style.transform = "translate3d(" + (x - 6) + "px," + (y - 6) + "px,0)";
    wand.classList.toggle("hot", !!ev.target.closest("a,button,label,summary,[role=button]"));
    if (!document.body.classList.contains("wand-active")) document.body.classList.add("wand-active");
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
    var clockState;

    function updateCountdowns() {
      var now = Date.now();
      cdContainers.forEach(function (box) {
        var phase = C.schedule(now).phase;
        var terminal = !Number.isFinite(startMs) || now >= startMs;
        if (terminal) {
          if (clockState === phase) return;
          clockState = phase;
          $("#countdown-heading").textContent = "Campus final";
          box.textContent = !Number.isFinite(startMs) ? "Date to be announced"
            : phase === "concluded" ? "Final concluded" : phase === "judging" ? "Judging underway" : "Hackwarts is live!";
          box._cdReady = false;
          return;
        }
        if (clockState !== "counting") {
          $("#countdown-heading").textContent = "The final begins in";
          clockState = "counting";
        }
        var sec = Math.ceil((startMs - now) / 1000);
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
            if (box._cdPrev[idx] !== undefined && box._cdBoxes[idx] && fxOn && !reduced) {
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
    var rc = HWEntries.receipt();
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
      if (rPanel && HWEntries.takeAnimation()) rPanel.dataset.autoplay = "true";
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
    if (C.API_URL) {
      $("#demo-review").hidden = true;
      $("#phone-field").hidden=false;
      $("#r-phone").disabled=false;
      $("#r-college").closest(".field").classList.remove("full");
      $("#consent-copy").textContent = "I agree to the rules and have each teammate’s permission to share their details for registration and event coordination.";
    }
    if (C.API_URL || !C.REG_OPEN) $(".reg-preview-note").hidden = true;
    var formWrap = $("#reg-form-wrap");
    var steps = $$(".reg-step", regForm);
    var chips = $$(".progress-chips li");
    var errBox = $("#reg-errors");
    var subBtn = $("#reg-submit");
    var cur = 0;
    var flow = C.API_URL ? "registration-" : "demo-";
    regForm.addEventListener("input", function () { hwMark(flow + "started"); }, { once: true });
    var submitLabel = C.API_URL ? "Submit entry to the Goblet" : "Save demo entry";
    subBtn.lastChild.textContent = " " + submitLabel;

    if (C.REG_OPEN) {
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
      // Build the rows once so changing the team size never destroys a name or email.
      for (var m = 2; m <= C.MAX_TEAM; m++) {
        var row = document.createElement("div");
        row.className = "form-grid member-fields";
        var heading = document.createElement("h3");
        heading.className = "field full";
        heading.textContent = "Member " + m;
        row.append(heading);
        var memberFields = [["n","Full name","text"],["e","Email","email"]];
        if (C.API_URL) memberFields.push(["p","Phone number","tel"],["c","College / University","text"],
          ["b","Course / Branch","text"],["y","Year of study","select"]);
        memberFields.forEach(function (spec) {
          var wrap = document.createElement("div"), label = document.createElement("label");
          wrap.className = "field";
          var input = spec[2] === "select" ? $("#r-year").cloneNode(true) : document.createElement("input");
          if (spec[2] !== "select") {
            input.type = spec[2];
            input.maxLength = spec[2] === "email" ? 254 : spec[2] === "tel" ? 25 : 180;
          }
          input.name = input.id = label.htmlFor = "m" + m + spec[0];
          input.required = true;
          input.autocomplete = "off";
          label.textContent = spec[1] + " *";
          wrap.append(label,input);
          row.append(wrap);
        });
        memBox.append(row);
      }
      function renderMembers() {
        Array.from(memBox.children).forEach(function (row, index) {
          row.hidden = index + 2 > Number(sizeSel.value);
          $$("input,select", row).forEach(function (input) {
            input.disabled = row.hidden;
            if (row.hidden) clearError(input);
          });
        });
      }
      sizeSel.addEventListener("change", function () {
        renderMembers();
        if (!errBox.hidden) updateErrors();
      });
      renderMembers();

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
          legend.focus({ preventScroll: true });
          legend.scrollIntoView({ block: "start", behavior: "instant" });
        }
      }

      function clearError(el) {
        var prev = el.parentNode.querySelector(".field-err");
        if (prev) prev.remove();
        el.removeAttribute("aria-invalid");
        el.removeAttribute("aria-describedby");
        el.setCustomValidity("");
      }
      function focusInvalid(input) {
        input.focus({ preventScroll: true });
        input.scrollIntoView({ block: "center", behavior: "instant" });
      }
      function updateErrors() {
        var invalid = $$('[aria-invalid="true"]', steps[cur]);
        errBox.hidden = !invalid.length;
        if (!invalid.length) return;
        var first = invalid[0];
        var jump = document.createElement("button");
        jump.type = "button";
        jump.textContent = "Go to " + (first.labels[0]?.textContent.replace("*", "").trim() || "first error");
        if (first === $("#r-consent")) jump.textContent = "Review consent";
        jump.onclick = function () { focusInvalid(first); };
        errBox.replaceChildren("Check " + invalid.length + (invalid.length === 1 ? " field. " : " fields. "), jump);
      }
      function validateStep(n, silent) {
        var bad = [];
        var emails = new Set();
        if (n === 1) emails.add($("#r-email").value.trim().toLowerCase());
        $$("input,select,textarea", steps[n]).forEach(function (el) {
          clearError(el);
          if (el.disabled) return;
          if(el.type==="tel"&&!/^\+?(?!0+$)[0-9]{8,15}$/.test(el.value.trim().replace(/[ ()-]/g,"")))
            el.setCustomValidity("Enter a phone number with 8–15 digits, including the country code if needed.");
          if (el.type === "text" && el.required && !el.value.trim()) el.setCustomValidity("Enter a value.");
          if (el.type === "email" && el.value) {
            var address = el.value.trim().toLowerCase();
            if (emails.has(address)) el.setCustomValidity("Use a different email for each team member.");
            emails.add(address);
          }
          if (!el.checkValidity()) {
            bad.push(el);
            if (silent) return;
            el.setAttribute("aria-invalid", "true");
            var msg = document.createElement("span");
            msg.className = "field-err";
            msg.id = (el.id || el.name) + "-error";
            el.setAttribute("aria-describedby", msg.id);
            msg.textContent = el.validationMessage;
            el.parentNode.appendChild(msg);
          }
        });
        if (bad.length && !silent) {
          hwMark(flow + "step-" + (n + 1) + "-error");
          updateErrors();
          focusInvalid(bad[0]);
        }
        return !bad.length;
      }

      function collectData() {
        var fd = new FormData(regForm), obj = {};
        fd.forEach(function (v, k) { obj[k] = v.trim(); });
        return obj;
      }

      function buildReview() {
        var d = collectData();
        var dl = $("#review-list");
        if (!dl) return;
        var rows = [
          ["Leader Name", d.name],
          ["Email", d.email],
          ...(d.phone?[["Phone", d.phone]]:[]),
          ["College", d.college],
          ["Course & Year", d.course + " — " + d.year],
          ["Team Name", d.team + " (" + d.size + " members)"],
          ["Preferred House / Track", d.track]
        ];
        for (var m = 2; m <= parseInt(d.size, 10); m++) {
          rows.push(["Member " + m, ["n","e","p","c","b","y"].map(function (suffix) {
            return d["m" + m + suffix];
          }).filter(Boolean).join(" · ")]);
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
        b.addEventListener("click", function () { if (validateStep(cur)) { showStep(cur + 1, true); saveDraft(); } });
      });
      $$("[data-back]", regForm).forEach(function (b) {
        b.addEventListener("click", function () { showStep(cur - 1, true); saveDraft(); });
      });
      var draftKey = HWEntries.draftKey;
      var saved = $("#draft-status"), discard = $("#discard-draft");
      var submitted = false;
      var clientToken = window.crypto?.randomUUID?.() || String(Date.now());
      var fields = $$("input[name], select[name]", regForm).filter(function (field) {
        return field.name !== "consent";
      });

      // Keep inactive members in this tab, but never include them in a submission.
      function saveDraft() {
        if (submitted) return;
        var values = {};
        fields.forEach(function (field) {
          if (field.type !== "radio" || field.checked) values[field.name] = field.value;
        });
        discard.hidden = false;
        try {
          sessionStorage.setItem(draftKey, JSON.stringify({ values: values, step: cur, clientToken: clientToken }));
          saved.textContent = "Draft saved in this tab";
        } catch {
          saved.textContent = "Draft storage unavailable. Keep this page open.";
        }
      }
      function clearDraft() {
        try { sessionStorage.removeItem(draftKey); } catch {}
      }
      function restoreDraft() {
        var draft;
        try { draft = JSON.parse(sessionStorage.getItem(draftKey)); } catch {}
        if (!draft || !draft.values) return 0;
        fields.forEach(function (field) {
          var value = draft.values[field.name];
          if (typeof value !== "string") return;
          if (field.type === "radio") field.checked = field.value === value;
          else field.value = value;
        });
        if (!sizeSel.value) sizeSel.selectedIndex = 0;
        renderMembers();
        if (typeof draft.clientToken === "string") clientToken = draft.clientToken;
        discard.hidden = false;
        saved.textContent = "Draft restored in this tab";
        var step = 0;
        while (step < 2 && step < draft.step && validateStep(step, true)) step++;
        return step;
      }
      discard.onclick = function () {
        if (submitted || !confirm("Discard this registration draft and clear all fields?")) return;
        clearDraft();
        regForm.reset();
        fields.forEach(function (field) {
            if (field.readOnly) return;
          if (field.type === "radio") field.checked = field === $("input[name=track]", regForm);
          else if (field.tagName === "SELECT") field.selectedIndex = 0;
          else field.value = "";
          clearError(field);
        });
        renderMembers();
        $$(".signed-field", regForm).forEach(function (field) {
          field.classList.remove("signed-field");
        });
        $("#review-list").replaceChildren();
        $("input[name=track]:checked", regForm).dispatchEvent(new Event("change", { bubbles: true }));
        clientToken = window.crypto?.randomUUID?.() || String(Date.now());
        saved.textContent = "Draft cleared";
        discard.hidden = true;
        showStep(0, true);
      };
      regForm.addEventListener("input", function (ev) {
        var hadError = ev.target.hasAttribute("aria-invalid");
        clearError(ev.target);
        if (hadError) updateErrors();
        if (ev.target.name !== "consent") saveDraft();
      });
      regForm.addEventListener("change", function (ev) {
        if (ev.isTrusted && ev.target.name !== "consent") saveDraft();
      });
      $("#r-consent").checked = false;
      showStep(restoreDraft(), false);
      regForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        updateAvailability();
        if (!C.schedule().available || submitted || cur !== 2 || !validateStep(2)) return;
        for (var index = 0; index < 2; index++) {
          if (!validateStep(index, true)) {
            showStep(index, true);
            validateStep(index);
            return;
          }
        }
        submitted = true;
        discard.disabled = true;
        $$("[data-back]", regForm).forEach(function (button) { button.disabled = true; });
        subBtn.disabled = true;
        subBtn.textContent = C.API_URL ? "Submitting entry…" : "Saving demo entry…";
        var payload = collectData();
        payload.clientToken = clientToken;
        function fail(err) {
          if (scope.signal.aborted) return;
          hwMark(flow + "save-error");
          submitted = false;
          discard.disabled = false;
          $$("[data-back]", regForm).forEach(function (button) { button.disabled = false; });
          subBtn.disabled = false;
          subBtn.textContent = submitLabel;
          if (errBox) {
            errBox.hidden = false;
            errBox.textContent = err.message;
            errBox.tabIndex = -1;
            errBox.focus();
          }
        }
        HWEntries.submit(payload, scope.signal).then(function (receipt) {
          if (!receipt || scope.signal.aborted) return;
          clearDraft();
          hwMark(flow + "completed");
          HWPages.navigate("event.html");
        }, fail);
      });
    }
  }
};
