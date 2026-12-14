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

  // Dates from Sponsorship Proposal PDF (tentative) — set to null to show "Date to be announced"
  COUNTDOWN_FROM: "2026-12-13T00:00:00+05:30",
  EVENT_START: "2027-02-13T09:00:00+05:30",
  EVENT_END: "2027-02-14T09:00:00+05:30",
  REG_START: "2026-12-18T00:00:00+05:30",
  ROUND1_RESULT_DAY: "2027-02-07T00:00:00+05:30",
  // Leave these unset until the organizers confirm the times.
  JUDGING_START: null,
  WINNERS_AT: null,
  REG_OPEN_DATE: "18 Dec 2026 (Tentative)",
  REG_DEADLINE: "2027-01-30T23:59:00+05:30",
  REG_DEADLINE_LABEL: "30 Jan 2027 (Tentative)",
  ROUND1_RESULT_LABEL: "7 Feb 2027 (Tentative)",
  FINAL_ROUND_LABEL: "13–14 Feb 2027 (Tentative)",

  REG_OPEN: true, // false turns every Register button into "Registration closed"
  TZ: "Asia/Kolkata",

  VENUE: "Inderprastha Engineering College (IPEC)",
  VENUE_SUB: "Ghaziabad (Main Auditorium & Labs)",
  ELIGIBILITY: "Open to all college students",
  ELIGIBILITY_SUB: "Free Registration • Certificates for all",
  MIN_TEAM: 3,
  MAX_TEAM: 5,
  TEAM_LABEL: "3 – 5 Members",
  TEAM_SUB: "Free Entry • Expected 2,000–3,000 students",

  PRIZE_POOL: "₹1.5 Lakh",
  PRIZE_SUB: "Plus Goodies & Participation Certificates",

  // Contact (from Sponsorship Proposal PDF; Discord & Instagram not provided -> TBD)
  CONTACT_NAME: "Nikhil Singh",
  CONTACT_ROLE: "PR & Sponsorship Lead",
  EMAIL: "nikhil07singh07@gmail.com",
  PHONE: "8860325054",
  DISCORD: "",     // TBD — set Discord invite URL when ready
  INSTAGRAM: "",   // TBD — set Instagram URL when ready
  INSTAGRAM_HANDLE: "@hackwarts (TBD)",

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
  API_URL: null
};
