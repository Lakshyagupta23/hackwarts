const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../js/config.js"), "utf8");
const window = {};
vm.runInNewContext(source, { window });
const c = window.HW_CONFIG;
assert.equal(c.labels.opening, "4 Feb 2027");
assert.equal(c.labels.deadline, "8 Feb 2027");
assert.equal(c.labels.results, "9 Feb 2027");
assert.equal(c.labels.final, "13–14 Feb 2027");
const at = (key, offset = 0) => c.schedule(Date.parse(c[key]) + offset);

// The static preview must never require a real submission window.
assert.equal(c.API_URL, null);
assert(at("REG_START", -60000).available && at("EVENT_END", 60000).available);
if (!c.JUDGING_START) assert.equal(c.labels.judging, "To be announced");
if (!c.WINNERS_AT) assert.equal(c.labels.winners, "To be announced");

// Simulate a configured endpoint in memory only. No network requests.
c.API_URL = "https://example.invalid/";
for (const [boundary, before, after] of [
  ["REG_START", "upcoming", "open"],
  ["REG_DEADLINE", "open", "closed"],
  ["ROUND1_RESULT_DAY", "closed", "results"],
  ["EVENT_START", "finals", "live"],
  ["EVENT_END", "live", "concluded"],
]) {
  // Results day starts one minute after the registration cutoff.
  for (const delta of [-30000, -1, 0, 30000]) {
    const expected = delta < 0 ? before : after;
    const state = at(boundary, delta);
    assert.equal(state.phase, expected, boundary + " " + delta);
    assert.equal(state.available, expected === "open");
  }
}
assert.equal(at("REG_DEADLINE", 60000).phase, "results");
assert.equal(at("ROUND1_RESULT_DAY", 86400000 - 1).phase, "results");
assert.equal(at("ROUND1_RESULT_DAY", 86400000).phase, "finals");
c.REG_OPEN = false;
assert.equal(at("REG_START").available, false);
assert.equal(at("REG_START").label, "Paused");
c.API_URL = null;
assert.equal(at("REG_START").available, false);
console.log("Schedule boundaries, preview and override passed");
