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
  assert.equal(event.registration_enabled,false,"Demo builds must not enable registration");
  await check("/api/auth",503);
  await check("/api/receipt",503);
  await check("/api/team",503);
  await check("/api/operations",405);
  const workbook=await fetch(origin+"/api/operations",{method:"POST",headers:{origin,"Content-Type":"application/json"},
    body:JSON.stringify({action:"workbook",reason:"Closed access test"}),signal:AbortSignal.timeout(12000)});
  assert.equal(workbook.status,503,"Staff exports must remain disabled during preview");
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
  console.log("API healthy, event available, registration disabled, private files excluded");
})().catch(err=>{console.error(err.message);process.exitCode=1;});
