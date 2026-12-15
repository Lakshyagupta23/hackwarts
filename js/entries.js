// Browser-side entry handling. Demo records and live acknowledgements never
// share a draft, receipt, or pass. Only an explicit API_URL enables a POST.
window.HWEntries = (() => {
  "use strict";
  const C = window.HW_CONFIG;
  const entriesKey = "hw_demo_entries";
  const demo = !C.API_URL;
  const receiptKey = demo ? "hw_receipt" : "hw_live_receipt";
  const draftKey = demo ? "hw_registration_v1" : "hw_live_registration_v1";
  const animationKey = demo ? "hw_anim" : "hw_live_anim";
  let current, pendingAnimation = false;

  function stored() {
    const rows = JSON.parse(localStorage.getItem(entriesKey) || "[]");
    if (!Array.isArray(rows)) throw Error("Invalid saved teams");
    return rows;
  }
  function valid(row) {
    const data = row?.data;
    return /^HW-[A-Z0-9]{1,8}$/.test(row?.reference) && data &&
      [data.name, data.team, data.college, data.track].every(s => typeof s === "string" && s.trim()) &&
      Number.isInteger(+data.size) && +data.size >= 1 && +data.size <= C.MAX_TEAM &&
      Array.from({ length: +data.size - 1 }, (_, i) => data["m" + (i + 2) + "n"])
        .every(s => typeof s === "string" && s.trim());
  }
  function teams() {
    if (!demo) return [];
    try { return stored().filter(valid).reverse(); }
    catch { return []; }
  }
  function saveDemo(payload) {
    const rows = stored();
    const previous = rows.find(row => valid(row) && row.data.clientToken === payload.clientToken);
    if (previous) return previous.reference;
    // The Common Room needs the roster, not email addresses or consent.
    const { name, college, team, track, size, clientToken } = payload;
    const data = { name, college, team, track, size, clientToken };
    for (let i = 2; i <= +size; i++) data["m" + i + "n"] = payload["m" + i + "n"];
    let reference;
    do {
      const id = crypto.getRandomValues(new Uint32Array(1))[0];
      reference = "HW-" + id.toString(36).toUpperCase().padStart(6, "0");
    } while (rows.some(row => row?.reference === reference));
    rows.push({ reference, at: new Date().toISOString(), data });
    localStorage.setItem(entriesKey, JSON.stringify(rows));
    return reference;
  }
  function remove(reference) {
    if (!demo) return;
    const rows = stored().filter(row => row?.reference !== reference);
    localStorage.setItem(entriesKey, JSON.stringify(rows));
    localStorage.removeItem("hw_round1_" + reference);
    if (current?.reference === reference) {
      current = null;
      pendingAnimation = false;
    }
    try {
      if (JSON.parse(sessionStorage.getItem(receiptKey))?.reference === reference) {
        sessionStorage.removeItem(receiptKey);
        sessionStorage.removeItem(animationKey);
      }
    } catch { /* A removed team is also filtered out on read. */ }
  }
  function receipt() {
    let record = current;
    if (!record) {
      try { record = JSON.parse(sessionStorage.getItem(receiptKey)); }
      catch { return null; }
    }
    if (!record?.reference || record.demo !== demo) return null;
    if (demo && !teams().some(row => row.reference === record.reference)) return null;
    return record;
  }
  function takeAnimation() {
    const play = pendingAnimation;
    pendingAnimation = false;
    try {
      const saved = sessionStorage.getItem(animationKey) === "1";
      sessionStorage.removeItem(animationKey);
      return play || saved;
    } catch { return play; }
  }

  async function post(payload, signal) {
    const request = new AbortController();
    const cancel = () => request.abort();
    signal.addEventListener("abort", cancel, { once: true });
    const timeout = setTimeout(cancel, 15000);
    try {
      const response = await fetch(C.API_URL, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload), signal: request.signal,
      });
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        const messages = {
          sign_in_required: "Sign in through Owl Post and retry with your saved details.",
          identity_mismatch: "Sign in with the same email address as your team leader.",
          entry_conflict: "Check your Common Room for an existing entry. If you have none, check the team emails or contact the organizers.",
          closed: "Registration is closed. Your draft is still here.",
          duplicate_member: "Each team member needs a different email address.",
          rate_limited: "Please wait a minute before trying again."
        };
        if (Object.hasOwn(messages, detail?.error)) throw new Error(messages[detail.error], { cause: "entry" });
        throw Error();
      }
      const result = await response.json();
      if (typeof result?.reference !== "string" || !result.reference.trim()) throw Error();
      return result.reference.trim();
    } catch (error) {
      if (error?.cause === "entry") throw error;
      throw Error("We couldn’t confirm your entry. Your details are still here. Retry with the same details or contact the organizers.");
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
    }
  }
  async function submit(payload, signal) {
    if (signal.aborted || !C.schedule().available) throw Error("Registration is closed.");
    let reference;
    if (demo) {
      try { reference = saveDemo(payload); }
      catch { throw Error("Couldn’t save this demo team. Check browser storage and try again."); }
    } else reference = await post(payload, signal);
    if (signal.aborted) return;
    current = { reference, demo, team: payload.team, track: payload.track };
    pendingAnimation = true;
    // The write already succeeded. A blocked receipt cache must not prompt
    // another submission. The router keeps this module alive across pages.
    try {
      sessionStorage.setItem(receiptKey, JSON.stringify(current));
      sessionStorage.setItem(animationKey, "1");
    } catch { /* Use the in-memory receipt for this visit. */ }
    return current;
  }
  return { draftKey, submit, receipt, takeAnimation, teams, remove };
})();
