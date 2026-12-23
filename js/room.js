window.HWPages.room = function (scope) {
  "use strict";
  const $ = (s) => document.querySelector(s),
    C = HW_CONFIG;
  const sample = {
    reference: "PREVIEW",
    data: {
      name: "Aarohi Rao",
      team: "Midnight Makers",
      college: "IPEC, Ghaziabad",
      size: 3,
      track: "Innovate",
      m2n: "Kabir Jain",
      m3n: "Mira Das",
    },
  };
  const list = HWEntries.teams();
  const preview = !list.length;
  if (preview) list.push(sample);
  const canvas = $("#student-pass"),
    picker = $("#entry-list");
  let entry,
    member = 0,
    people,
    photo,
    photoVersion = 0;
  // Keep the native modal within the painted room, even when the viewport changes.
  const room = $(".room-illustration");
  const desk = $("#room-desk");
  const sheet = $(".room-sheet");
  const close = $(".sheet-close");
  const panels = Array.from(desk.querySelectorAll(".sheet-content > section"));
  function positionDesk() {
    if (!desk.open) return;
    const box = room.getBoundingClientRect();
    const top = Math.max(box.top, $(".site-header").getBoundingClientRect().bottom, 0);
    const height = Math.max(0, Math.min(innerHeight, box.bottom) - top);
    desk.style.setProperty("--viewport-height", Math.max(0, height - 40) + "px");
    Object.assign(desk.style, {
      left: box.left + "px",
      top: top + "px",
      width: box.width + "px",
      height: height + "px",
    });
  }
  function openPanel(id) {
    if (live && id === "pass") return;
    const panel = panels.find((el) => el.id === id);
    if (!panel) return;
    const box = room.getBoundingClientRect();
    const headerBottom = $(".site-header").getBoundingClientRect().bottom;
    if (Math.min(innerHeight, box.bottom) - Math.max(box.top, headerBottom, 0) < 280) {
      room.scrollIntoView({ block: "center", behavior: "instant" });
    }
    for (const item of panels) item.hidden = item !== panel;
    desk.dataset.panel = id;
    if (id === "pass") {
      paint();
      hwMark(preview ? "sample-pass-opened" : "demo-pass-opened");
    }
    desk.setAttribute("aria-labelledby", panel.querySelector("h2").id);
    if (!desk.open) desk.showModal();
    positionDesk();
    $(".sheet-content").scrollTop = 0;
    close.focus({ preventScroll: true });
    if (live && id === "team") refreshTeam();
    if (live && id === "notices") refreshNotices();
    if (live && C.SUBMISSIONS && id === "journal") refreshProject(id);
    if (document.body.classList.contains("magic")) {
      sheet.animate(
        [
          { opacity: 0, transform: "translateY(8px) scale(.98)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 220, easing: "ease-out" },
      );
    }
  }
  for (const button of room.querySelectorAll("[data-panel]")) {
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", "room-desk");
    button.onclick = () => openPanel(button.dataset.panel);
  }
  close.onclick = () => desk.close();
  desk.onclick = (event) => {
    if (event.target === desk) desk.close();
  };
  scope.observe(new ResizeObserver(positionDesk)).observe(room);
  scope.listen(window, "resize", positionDesk);
  scope.listen(window, "scroll", positionDesk, { passive: true });
  for (const [label, date] of [
    ["Registration opens", C.labels.opening],
    ["Registration closes", C.labels.deadline + " · " + C.labels.time],
    ["Round 1 results", C.labels.results],
    ["Campus final", C.labels.final],
  ]) {
    const term = document.createElement("dt"),
      value = document.createElement("dd");
    term.textContent = label;
    value.textContent = date;
    $("#room-dates").append(term, value);
  }
  const live = Boolean(C.AUTH_ENABLED && C.API_URL);
  let refreshTeam, refreshProject, noticeRequest = 0;
  async function refreshNotices() {
    const board = $("#notices");
    const heading = board.querySelector(".room-heading");
    const content = document.createElement("div");
    content.setAttribute("role", "status");
    content.textContent = "Loading notices…";
    board.replaceChildren(heading, content);
    const current = ++noticeRequest;
    const date = value => new Date(value).toLocaleString("en-IN", {
      timeZone:"Asia/Kolkata", dateStyle:"medium", timeStyle:"short"
    }) + " IST";
    try {
      const response = await fetch("/api/operations", {
        method:"POST", cache:"no-store", signal:scope.signal,
        headers:{"Content-Type":"application/json"}, body:JSON.stringify({action:"room"})
      });
      if (!response.ok) throw response.status;
      const data = await response.json();
      if (scope.signal.aborted || current !== noticeRequest) return;
      content.textContent = data.notices.length ? "" : "No notices for your team yet.";
      for (const notice of data.notices) {
        const p = document.createElement("p");
        p.textContent = date(notice.created_at) + " · " + notice.message;
        content.append(p);
      }
      const dates = document.createElement("dl");
      ["Registration opens","Registration closes","Round 1 results (tentative)","Event starts","Event ends"].forEach((label,i) => {
        const term = document.createElement("dt"), value = document.createElement("dd");
        term.textContent = label;
        value.textContent = i === 2 ? C.labels.results : date(data.dates[i > 2 ? i-1 : i]);
        dates.append(term,value);
      });
      content.append(dates);
    } catch (code) {
      if (!scope.signal.aborted && current === noticeRequest)
        content.textContent = code===401 ? "Sign in to view notices." : code===403 ?
          "Register your team to view notices." : "Unable to load notices. Close and retry.";
    }
  }
  if (live) {
    // A signed-in roster never falls back to demo passes or local drafts.
    room.querySelector('[data-panel="pass"]').hidden = true;
    $("#room-register").hidden = true;
    $("#room-status").textContent = "Open Team to manage your roster.";
    if(C.HOSTED){
      const refreshAccess=()=>{
        const signedIn=Boolean(scope.accountReady);
        for(const control of room.querySelectorAll("button[data-panel]"))control.hidden=!signedIn||control.dataset.panel==="pass";
        $("#room-status").textContent=signedIn?"Open Team to manage your roster.":
          "Your team and notices are available after sign-in.";
        $("#room-register").hidden=signedIn;
        $("#room-register").textContent="Registration details →";
      };
      scope.listen(window,"hw-session-ready",refreshAccess);
      refreshAccess();
    }
    const team = $("#team");
    team.replaceChildren(team.querySelector(".room-heading"));
    refreshTeam = window.HWTeam(scope, () => openPanel("team"));
    if (C.SUBMISSIONS && window.HWJournal) refreshProject = window.HWJournal(scope);
    return;
  }
  $("#return-to-team").onclick = () => openPanel("team");
  let drawPass;
  function paint() {
    if ($("#pass").hidden) return;
    drawPass ??= window.HWPass(canvas);
    drawPass(entry, member, photo);
    $("#pass-summary").textContent = [people[member], member ? "Member" : "Team leader", entry.data.team, entry.data.track, entry.reference + "-" + (member + 1)].join(" · ");
  }
  function choose(i) {
    member = i;
    photoVersion++;
    photo?.close();
    photo = null;
    $("#pass-photo").value = "";
    $("#choose-photo").textContent = "Add photo";
    $("#pass-message").textContent = "";
    [...$("#team-roll").children].forEach((el, k) => el.setAttribute("aria-pressed", k === i));
    paint();
  }
  function showTeam() {
    entry = list[picker.selectedIndex];
    const d = entry.data;
    $("#team-title").textContent = d.team;
    $("#team-meta").textContent = d.track + " • " + d.college;
    people = [d.name];
    for (let i = 2; i <= Math.min(5, Number(d.size)); i++) people.push(d["m" + i + "n"]);
    $("#roll-size").textContent = people.length + " members";
    $("#team-roll").replaceChildren(
      ...people.map((name, i) => {
        const button = document.createElement("button"),
          role = document.createElement("small");
        role.textContent = i ? "Member" : "Lead";
        button.append(name, role);
        button.onclick = () => {
          choose(i);
          openPanel("pass");
        };
        return button;
      }),
    );
    choose(0);
  }
  $("#room-status").textContent = preview
    ? "Sample team · Explore the room or create your own demo team."
    : "Demo registration saved in this browser • No entry has been sent.";
  $("#room-register").hidden = !preview || !C.schedule().available;
  $("#room-next").hidden = preview;
  $("#room-next").onclick = () => openPanel("pass");
  list.forEach((item, i) => picker.add(new Option(item.data.team + " · " + item.reference, i)));
  $("#entry-picker").hidden = list.length < 2;
  const receipt = HWEntries.receipt();
  const savedIndex = list.findIndex(item => item.reference === receipt?.reference);
  if (savedIndex >= 0) picker.selectedIndex = savedIndex;
  picker.onchange = showTeam;
  const msg = (s) => ($("#pass-message").textContent = s);
  $("#choose-photo").onclick = () => {
    if (photo) choose(member);
    else $("#pass-photo").click();
  };
  scope.disposeWith(() => {
    photoVersion++;
    photo?.close();
  });
  $("#pass-photo").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const token = ++photoVersion;
    try {
      if (file.size > 8000000 || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw Error();
      const bitmap = await createImageBitmap(file);
      if (token !== photoVersion) {
        bitmap.close();
        return;
      }
      photo = bitmap;
      $("#choose-photo").textContent = "Remove photo";
      paint();
    } catch {
      msg("Choose a JPG, PNG or WebP file smaller than 8 MB.");
    }
  };
  function download(blob, name) {
    const url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  async function savePass(share) {
    const name = "Hackwarts-" + entry.reference + "-" + (member + 1) + ".png";
    const blob = await new Promise((resolve) => canvas.toBlob(resolve));
    if (!blob) return msg("Could not prepare the pass. Please try again.");
    if (share && navigator.canShare) {
      const data = {
        files: [new File([blob], name, { type: "image/png" })],
        title: "Hackwarts participant card",
      };
      if (navigator.canShare(data)) {
        try {
          await navigator.share(data);
          msg("Share sheet opened.");
          return;
        } catch (e) {
          if (e.name === "AbortError") return;
        }
      }
    }
    download(blob, name);
    msg(share ? "Card downloaded. You can share the PNG from your device." : "Pass downloaded as a PNG.");
  }
  $("#download-pass").onclick = () => savePass(false);
  $("#share-pass").onclick = () => savePass(true);
  const forget = $("#forget-demo");
  forget.hidden = preview;
  forget.onclick = () => {
    if (!confirm("Remove this demo team and any old project draft from this browser?")) return;
    try {
      HWEntries.remove(entry.reference);
      location.reload();
    } catch {
      $("#team-message").textContent = "Unable to remove this team. Check your browser storage settings.";
    }
  };
  showTeam();
};
