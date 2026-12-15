import {test,expect,vi} from "vitest";
import {PGlite} from "@electric-sql/pglite";
import {readFileSync,readdirSync} from "node:fs";
import submissions,{submissionCommand} from "../api/submissions";
import {cleanup,unpack,processFile,type Files,InvalidDeck} from "../supabase/functions/project-files/files";

const uuid=()=>crypto.randomUUID();
const text="%PDF-1.7\n1 0 obj\n<<>>\nendobj\nstartxref\n9\n%%EOF\n";
const fields={project:"Makers",problem:"No garden",solution:"A rooftop garden",originality:"Water recovery",
 stack:"JS",repository:"https://example.test/src",prototype:"",presentation:"",demo:""};

test("submission endpoint stays closed, checks origin and validates PDF boundaries",async()=>{
 const origin="https://example.test";
 const request=(from:string)=>new Request(origin+"/api/submissions",{method:"POST",
   headers:{origin:from,"content-type":"application/json"},body:'{"action":"read","round":"round1"}'});
 try{
  vi.stubEnv("HACKWARTS_ORIGIN",origin);
  vi.stubEnv("HACKWARTS_SUBMISSIONS","off");
  expect((await submissions.fetch(request(origin))).status).toBe(503);
  expect((await submissions.fetch(request("https://unrelated.test"))).status).toBe(403);
  vi.stubEnv("HACKWARTS_SUBMISSIONS","on");
  vi.stubEnv("HACKWARTS_AUTH","on");
  expect((await submissions.fetch(request(origin))).status).toBe(401);
  expect(submissionCommand.safeParse({action:"read",round:"final",leader:true}).success).toBe(false);
  await expect(unpack(btoa("wrong type"))).rejects.toThrow(InvalidDeck);
  await expect(unpack(btoa("%PDF-1.7\ntruncated"))).rejects.toThrow(InvalidDeck);
  await expect(unpack("A".repeat(2796208))).rejects.toThrow(InvalidDeck);
 }finally{vi.unstubAllEnvs();}
});
test("private files, conflicts, stale saves, independent deadlines, frozen review and retry receipts",async()=>{
 const db=new PGlite();
 const run=(s:string)=>db.exec(s);
 const users=Array.from({length:6},uuid);
 const as=(i:number,aal="aal2")=>run(`reset role; set role authenticated;set app.uid='${users[i]}';set app.jwt='{"aal":"${aal}"}'`);
 async function rpc(name:string,args:object){
   return (await db.query<{data:any}>("select public."+name+"($1) data",[JSON.stringify(args)])).rows[0]!.data;
 }
 const call=(action:string,args:object={})=>rpc("project_portal",{action,round:"round1",...args});
 const files=new Map<string,Uint8Array>();
 const storage:Files={
   authorize:cmd=>rpc("project_portal",cmd),
   maintain:async(op,id)=>{
    await run("reset role; set role service_role");
    try{return (await db.query<{v:any}>("select public.deck_maintenance($1,$2) v",[op,id])).rows[0]!.v;}
    finally{await run("reset role; set role authenticated");}
   },
   async put(id,bytes){files.set(id,bytes);},
   async sign(id,seconds){expect(files.has(id)).toBe(true);return "signed-for-"+seconds;},
   async remove(id){files.delete(id);}
 };
 const windowArgs={open:"2020-01-01T00:00:00Z",close:"2099-01-01T00:00:00Z",reason:"Test schedule"};
 try{
  await run(readFileSync("tests/pg-fixture.sql","utf8"));
  // Historical shared submission flow, never deployed. Current rosters are leader-only.
  for(const f of readdirSync("supabase/migrations").sort().filter(f=>f<"20261215183614"))await run(readFileSync("supabase/migrations/"+f,"utf8"));
  await run(readFileSync("tests/pg-open.sql","utf8"));
  for(const [i,id] of users.entries())await db.query("insert into auth.users values($1,$2,now())",[id,i+"@example.test"]);
  for(const [i,role] of [[4,"super_admin"]] as const)
    await db.query("insert into event_roles select id,$1,$2 from events",[users[i],role]);
  const info={name:"Leader",college:"IPEC",phone:"+919000000001",year:"1st Year",track:"Create",course:"CS",consent:"on"};
  for(const i of [0,2]){
    await as(i);
    await rpc("register_team",{...info,team:"Team"+i,email:i+"@example.test",clientToken:uuid(),
      members:[1,5].map(j=>({name:"Teammate",email:j+"@example.test"}))});
  }
  await as(0);
  const team=(await call("read")).team;
  const invite=(await rpc("team_portal",{action:"read"})).team.pending.find((i:any)=>i.email==="1@example.test");
  const save={team,fields,version:0,file:null};
  await expect(call("save",save)).rejects.toThrow(/locked/);
  await expect(call("window",windowArgs)).rejects.toThrow(/forbidden/);
  await as(4);
  await call("window",windowArgs);
  await call("window",{...windowArgs,round:"final"});
  expect((await call("schedule")).received).toBe(0);
  const entry=(await rpc("event_desk",{action:"list",query:"Team0"})).rows[0].id;
  await as(0);
  await expect(run("select public.deck_maintenance('cleanup',null)")).rejects.toThrow();
  await expect(run("select * from hw_private.submission_versions")).rejects.toThrow();
  const upload={team,action:"upload",round:"round1",mime:"application/pdf",data:btoa(text)};
  await expect(processFile(upload,{...storage,put:async()=>{throw Error("interrupted");}})).rejects.toThrow(/interrupted/);
  const file=(await processFile(upload,storage)).file;
  expect((await processFile(upload,storage)).file).toBe(file);
  expect(files.size).toBe(1);
  const abandon=(await processFile({...upload,data:btoa(text.replace("1.7","1.6"))},storage)).file;
  const first=await call("save",save);
  expect(first.version).toBe(1);
  await expect(call("freeze",{team,version:1})).rejects.toThrow(/incomplete/);
  await as(4);
  expect((await call("inspect",{entry})).fields).toBeUndefined();
  await as(2);
  const other=(await call("read")).team;
  await expect(call("save",{...save,team:other,file})).rejects.toThrow(/invalid_file/);
  await expect(call("download",{team:other,file})).rejects.toThrow(/forbidden/);
  await as(1);
  await rpc("team_portal",{...info,action:"accept",id:invite.id});
  await expect(call("save",save)).rejects.toThrow(/conflict/);
  expect((await call("save",{...save,version:1,file,fields:{...fields,project:"Frozen"}})).version).toBe(2);
  await expect(call("freeze",{version:2,team})).rejects.toThrow(/forbidden/);
  await as(0);
  expect((await call("history",{team,version:1})).fields.project).toBe("Makers");
  const receipt=await call("freeze",{version:2,team});
  expect(receipt.receipt).toBeTruthy();
  await expect(call("schedule")).rejects.toThrow(/forbidden/);
  await as(4);
  expect((await call("schedule")).received).toBe(1);
  expect((await call("schedule",{round:"final"})).received).toBe(0);
  await as(0);
  await expect(call("save",{...save,version:2})).rejects.toThrow(/locked/);
  await expect(call("save",{...save,round:"final"})).rejects.toThrow(/locked/);
  await as(3);
  await expect(call("inspect",{entry})).rejects.toThrow(/forbidden/);
  await run(`reset role;
     insert into hw_private.submission_readers values('${team}','round1','${users[3]}');
     update hw_private.project_files set created_at=now()-interval '2 days';
     update hw_private.submission_windows set closes_at=now() where round_key='round1';
     update registrations set status='confirmed' where team_id='${team}'`);
  await cleanup(storage);
  expect(files.has(String(abandon))).toBe(false);
  expect(files.has(String(file))).toBe(true);
  await as(3,"aal1");
  await expect(call("inspect",{entry})).rejects.toThrow(/forbidden/);
  await as(4);
  const view=await processFile({action:"inspect",round:"round1",entry},storage);
  expect(view).toMatchObject({url:"signed-for-60",fields:{project:"Frozen"},version:2});
  await as(0);
  expect(await call("freeze",{version:2,team})).toEqual(receipt);
  expect((await call("save",{...save,round:"final"})).version).toBe(1);
  await as(2);
  await expect(call("save",{...save,team:other})).rejects.toThrow(/locked/);
  await run("reset role");
  expect((await db.query("select count(*)::int n from hw_private.submissions")).rows).toEqual([{n:1}]);
 }finally{await db.close();}
},60000);
