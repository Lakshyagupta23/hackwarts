/* ==========================================================================
   HACKWARTS CONFIGURATION — Single source of truth for dates, venue & links
   Values populated from Hackwarts Sponsorship Proposal PDF & PRD v2.0.
   Items not supplied in either document are explicitly marked "TBD".
   ========================================================================== */
window.HW_CONFIG = {
  EVENT_NAME: "Hackwarts",
  TAGLINE: "Where Magic Meets Code",
  ORGANIZER: "HackSphere",
  COLLEGE: "Inderprastha Engineering College (IPEC), Ghaziabad",

  // Final dates confirmed (13–14 Feb 2027); set to null to show "Date to be announced"
  COUNTDOWN_FROM: "2026-12-13T00:00:00+05:30",
  EVENT_START: "2027-02-13T09:00:00+05:30",
  EVENT_END: "2027-02-14T09:00:00+05:30",
  REG_START: "2026-12-18T00:00:00+05:30",
  ROUND1_RESULT_DAY: "2027-02-07T00:00:00+05:30",
  // Leave these unset until the organizers confirm the times.
  JUDGING_START: null,
  WINNERS_AT: null,
  REG_DEADLINE: "2027-01-30T23:59:00+05:30",

  REG_OPEN: true, // Emergency switch. False also disables local previews.
  TZ: "Asia/Kolkata",

  VENUE: "Inderprastha Engineering College (IPEC)",
  VENUE_SUB: "Ghaziabad (Main Auditorium & Labs)",
  ELIGIBILITY: "Open to all college students",
  ELIGIBILITY_SUB: "Free Registration • Certificates for all",
  MIN_TEAM: 3,
  MAX_TEAM: 5,
  TEAM_SUB: "Free Entry • Expected 2,000–3,000 students",

  PRIZE_POOL: "₹1.5 Lakh",
  PRIZE_SUB: "Plus Goodies & Participation Certificates",

  // Contact (Discord not provided -> TBD)
  CONTACT_NAME: "Nikhil Singh",
  CONTACT_ROLE: "PR & Sponsorship Lead",
  EMAIL: "nikhil07singh07@gmail.com",
  PHONE: "8860325054",
  DISCORD: "",     // TBD — set Discord invite URL when ready
  INSTAGRAM: "https://www.instagram.com/hacksphereipec/",
  INSTAGRAM_HANDLE: "@hacksphereipec",

  // Core Theme & Preferred Domain (PDF) + Four Houses (Mockup / PRD)
  CORE_THEME: "Open Innovation",
  PREFERRED_DOMAIN: "Web3",
  TRACKS: [
    { id: "innovate", name: "Innovate", house: "green", desc: "Open Innovation for real-world impact", example: "Map step-free routes between campus buildings." },
    { id: "create",   name: "Create",   house: "burgundy", desc: "Design, Web3 & digital experiences", example: "Build a gallery where students can exhibit digital art." },
    { id: "automate", name: "Automate", house: "teal", desc: "AI agents, tools & productivity", example: "Turn meeting notes into tasks with owners and deadlines." },
    { id: "beyond",   name: "Beyond",   house: "navy", desc: "Bold ideas & decentralized futures", example: "Build a peer-to-peer message board that works offline." }
  ],

  // Backend endpoint: set to your API URL accepting POST JSON and returning {"reference":"HW-XXXX"}.
  // While null, registration runs honestly in DEMO mode using browser localStorage.
  AUTH_ENABLED: false,
  HOSTED: false,
  SUBMISSIONS: false,
  API_URL: null
};

// Format every published date from the same IST timestamps used by the clocks.
(() => {
  const c = window.HW_CONFIG;
  if(c.HOSTED){
    c.AUTH_ENABLED=true;
    c.API_URL="/api/registrations";
    c.registrationEnabled=false;
    c.emailSignIn=false;
  }
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone: c.TZ, day: "numeric", month: "short", year: "numeric",
  });
  const date = (value) => value ? day.format(new Date(value)) : "To be announced";
  const start = date(c.EVENT_START), end = date(c.EVENT_END);
  const dates = start === end ? start :
    start.split(" ").slice(1).join(" ") === end.split(" ").slice(1).join(" ")
      ? start.split(" ")[0] + "–" + end : start + " – " + end;
  const time = c.REG_DEADLINE ? new Intl.DateTimeFormat("en-US", {
    timeZone: c.TZ, hour: "numeric", minute: "2-digit",
  }).format(new Date(c.REG_DEADLINE)) + " IST" : "Time to be announced";
  c.labels = {
    opening: date(c.REG_START), deadline: date(c.REG_DEADLINE), time,
    results: date(c.ROUND1_RESULT_DAY), final: dates, end,
    judging: date(c.JUDGING_START), winners: date(c.WINNERS_AT),
    team: c.MIN_TEAM + "–" + c.MAX_TEAM, prize: c.PRIZE_POOL,
  };
  // All boundaries are instants in IST. The results notice covers a whole
  // calendar day. The demo remains available outside the submission window.
  let opens = Date.parse(c.REG_START), closes = Date.parse(c.REG_DEADLINE);
  const results = Date.parse(c.ROUND1_RESULT_DAY);
  let begins = Date.parse(c.EVENT_START), ends = Date.parse(c.EVENT_END);
  const judging = Date.parse(c.JUDGING_START), winners = Date.parse(c.WINNERS_AT);
  c.schedule = (now = Date.now()) => {
    let phase = "unscheduled", milestone = -1, label = "";
    if (now >= winners) [phase, milestone, label] = ["concluded", 5, "Results"];
    else if (now >= judging) [phase, milestone, label] = ["judging", 4, "Judging"];
    else if (now >= ends) [phase, milestone, label] = ["concluded", c.JUDGING_START ? 4 : -1, "Up next"];
    else if (now >= begins) [phase, milestone, label] = ["live", 3, "Underway"];
    else if (now >= results + 86400000) [phase, milestone, label] = ["finals", 3, "Up next"];
    else if (now >= results) [phase, milestone, label] = ["results", 2, "Today"];
    else if (now >= closes) [phase, milestone, label] = ["closed", 1, "Closed"];
    else if (now >= opens && now < closes)
      [phase, milestone, label] = ["open", 0, !c.REG_OPEN ? "Paused" : c.API_URL ? "Open now" : "Preview only"];
    else if (now < opens) [phase, milestone, label] = ["upcoming", 0, "Up next"];
    const ready=!c.HOSTED||c.registrationEnabled;
    if(!ready&&phase==="open")label="Paused";
    return { phase, milestone, label, available: ready && c.REG_OPEN && (!c.API_URL || phase === "open") };
  };
  if(c.HOSTED){
    let pending;
    c.syncEvent=()=>{
      if(pending)return pending;
      pending=fetch("/api/event",{cache:"no-store",signal:AbortSignal.timeout(8000)})
        .then(r=>{if(!r.ok)throw Error();return r.json();})
        .then(event=>{
          const dates=[event.opens_at,event.closes_at,event.starts_at,event.ends_at].map(Date.parse);
          if(event.slug!=="hackwarts-2027"||!dates.every(Number.isFinite)||dates[0]>=dates[1]||dates[1]>dates[2]||dates[2]>=dates[3])throw Error();
          [opens,closes,begins,ends]=dates;
          Object.assign(c,{REG_START:event.opens_at,REG_DEADLINE:event.closes_at,EVENT_START:event.starts_at,EVENT_END:event.ends_at,
            registrationEnabled:event.registration_enabled===true,emailSignIn:event.email_sign_in===true,eventError:false});
          Object.assign(c.labels,{opening:date(event.opens_at),deadline:date(event.closes_at),
            time:new Intl.DateTimeFormat("en-US",{timeZone:c.TZ,hour:"numeric",minute:"2-digit"}).format(closes)+" IST"});
        }).catch(()=>{c.eventError=true;c.registrationEnabled=false;c.emailSignIn=false;})
        .finally(()=>{pending=null;window.dispatchEvent(new Event("hw-event-ready"));});
      return pending;
    };
    c.eventReady=c.syncEvent();
  }
})();
