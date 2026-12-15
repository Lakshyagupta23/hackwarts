const assert = require("node:assert/strict");
const origin = new URL(process.argv[2]).origin;
async function check(path, expected, method="GET") {
  const res = await fetch(origin + path, {method,signal:AbortSignal.timeout(12000)});
  assert.equal(res.status, expected, path + " returned " + res.status);
  if(expected===200) return res.json();
}
(async()=>{
  assert.deepEqual(await check("/api/health",200),{status:"ok"});
  await check("/api/health",405,"POST");
  assert.deepEqual(await check("/api/ready",200),{status:"ready"});
  const event = await check("/api/event",200);
  assert.equal(event.slug,"hackwarts-2027");
  assert.equal(typeof event.registration_enabled,"boolean");
  assert.equal(typeof event.email_sign_in,"boolean");
  if(event.registration_enabled)assert(event.email_sign_in,"Registration needs sign-in");
  const config=await fetch(origin+"/js/config.js",{cache:"no-store"});
  assert((await config.text()).includes("HOSTED: true"),"Connected browser build required");
  await check("/api/auth",401);
  await check("/api/receipt",401);
  await check("/api/team",401);
  const write=await fetch(origin+"/api/registrations",{method:"POST",headers:{origin,"Content-Type":"application/json"},body:"{}"});
  assert.equal(write.status,401,"Registration requires a verified session");
  await check("/api/operations",405);
  const workbook=await fetch(origin+"/api/operations",{method:"POST",headers:{origin,"Content-Type":"application/json"},
    body:JSON.stringify({action:"workbook",reason:"Closed access test"}),signal:AbortSignal.timeout(12000)});
  assert.equal(workbook.status,401,"Anonymous visitors cannot export contacts");
  await check("/server/roster.ts",404);
  await check("/inbox",404);
  await check("/api/submissions",405);
  const closed=await fetch(origin+"/api/submissions",{method:"POST",headers:{origin,"Content-Type":"application/json"},
    body:JSON.stringify({action:"read",round:"round1"}),signal:AbortSignal.timeout(12000)});
  assert.equal(closed.status,503);
  assert.equal((await closed.json()).error,"submissions_disabled");
  await check("/supabase/functions/project-files/index.ts",404);
  await check("/supabase/functions/owl-post/index.ts",404);
  await check("/scripts/rehearsal.ts",404);
  await check("/server/session.ts",404);
  await check("/package.json",404);
  console.log("API healthy, event available, anonymous access blocked, private files excluded");
})().catch(err=>{console.error(err.message);process.exitCode=1;});
