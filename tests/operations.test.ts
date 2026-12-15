import {PGlite} from "@electric-sql/pglite";
import {readFileSync,readdirSync} from "node:fs";
import {test,expect,vi} from "vitest";
import operations,{csv} from "../api/operations";

test("operations require same origin and a verified session, and neutralize spreadsheet formulas",async()=>{
  const origin="https://example.test";
  const send=(source:string)=>operations.fetch(new Request(origin+"/api/operations",{
    method:"POST",body:'{"action":"list"}',headers:{origin:source,"content-type":"application/json"}}));
  try {
    vi.stubEnv("HACKWARTS_ORIGIN",origin);
    vi.stubEnv("HACKWARTS_AUTH","on");
    expect((await send("https://wrong.test")).status).toBe(403);
    expect((await send(origin)).status).toBe(401);
    expect(csv([{college:'\t=1+1',team:'@hidden',track:'"quoted"'}])).toContain(`"'@hidden","""quoted""","' =1+1"`);
  } finally {vi.unstubAllEnvs();}
});

test("first administrator needs the reserved mailbox and a matching verified email OTP, once only",async()=>{
  const db=new PGlite();
  const run=(s:string)=>db.exec(s);
  const owner=crypto.randomUUID(),other=crypto.randomUUID();
  const as=(id:string,method="otp",email=id===owner?"owner@example.test":"other@example.test")=>
    run(`reset role;set role authenticated;set app.uid='${id}';set app.jwt='{"aal":"aal1","email":"${email}","amr":[{"method":"${method}"}]}'`);
  const desk=async()=>(await db.query<{data:{admin:boolean}}>(`select public.event_desk('{"action":"list","page":0,"query":"","status":""}') data`)).rows[0]!.data;
  try {
    await run(readFileSync("tests/pg-fixture.sql","utf8"));
    for(const f of readdirSync("supabase/migrations").sort())await run(readFileSync("supabase/migrations/"+f,"utf8"));
    await db.query("insert into auth.users values($1,'Owner@example.test',null),($2,'other@example.test',now())",[owner,other]);
    await run("insert into hw_private.initial_admin(event_id,email_hash) select id,sha256(convert_to('owner@example.test','UTF8')) from events");
    await as(other);
    await expect(desk()).rejects.toThrow(/forbidden/);
    const exportAll=async()=>db.query("select public.roster_desk($1) as entries",
      [JSON.stringify({action:"workbook",reason:"Empty registration rehearsal"})]);
    await expect(exportAll()).rejects.toThrow(/forbidden/);
    await expect(run("select * from hw_private.initial_admin")).rejects.toThrow();
    await as(owner);
    await expect(desk()).rejects.toThrow(/forbidden/);
    await run("reset role;update auth.users set email_confirmed_at=now()");
    await as(owner,"password");
    await expect(desk()).rejects.toThrow(/forbidden/);
    await as(owner,"otp","wrong@example.test");
    await expect(desk()).rejects.toThrow(/forbidden/);
    await as(owner);
    expect((await desk()).admin).toBe(true);
    expect((await desk()).admin).toBe(true);
    expect((await exportAll()).rows).toEqual([{entries:[]}]);
    await run("reset role");
    expect((await db.query("select actor_id from audit_logs where action='staff.initial_admin'")).rows).toEqual([{actor_id:owner}]);
    await run("delete from event_roles where role='super_admin'");
    await as(owner);
    await expect(desk()).rejects.toThrow(/forbidden/);
    await expect(exportAll()).rejects.toThrow(/forbidden/);
  } finally {await db.close();}
},60000);

test("staff roles, internal reviews, notices, schedule, pause and team draft isolation",async()=>{
  const db=new PGlite();
  const run=(s:string)=>db.exec(s);
  const uid=Array.from({length:5},()=>crypto.randomUUID());
  const as=(n:number,level="aal2")=>run(`reset role;set role authenticated;set app.uid='${uid[n]}';set app.jwt='{"aal":"${level}"}'`);
  const rpc=async(name:string,data:object)=>(await db.query<{result:any}>(`select public.${name}($1) result`,[JSON.stringify(data)])).rows[0]!.result;
  const desk=(action="list",args:object={})=>rpc("event_desk",{action,reason:"Test review only",...args});
  const room=(args:object={})=>rpc("common_room",{action:"room",...args});
  try{
    await run(readFileSync("tests/pg-fixture.sql","utf8"));
    for(const f of readdirSync("supabase/migrations").sort()) await run(readFileSync("supabase/migrations/"+f,"utf8"));
    await run(readFileSync("tests/pg-open.sql","utf8"));
    for(const [i,id] of uid.entries())await db.query("insert into auth.users values($1,$2,now())",[id,i+"@example.test"]);
    for(const [i,r] of ["participant","participant","super_admin"].entries())
      await db.query("insert into event_roles select id,$1,$2 from events",[uid[i+1],r]);
    const payload={name:"Leader",team:"Quills",track:"Create",college:"IPEC",course:"CS",phone:"+919000000001",year:"1st Year",
      clientToken:crypto.randomUUID(),email:"0@example.test",consent:"on",
      members:[{name:"Member",email:"4@example.test"},{name:"Peer",email:"5@example.test"}]};
    await as(0);
    const saved=await rpc("register_team",payload);
    const roster=(action:string,extra:object={})=>rpc("roster_desk",{action,reason:"Registration test",...extra});
    await expect(roster("workbook")).rejects.toThrow(/forbidden/);
    await expect(run("select * from hw_private.roster_people")).rejects.toThrow();
    await expect(run("select hw_private.create_roster('{}')")).rejects.toThrow(/permission denied/);
    await expect(desk()).rejects.toThrow(/forbidden/);
    const invite=(await rpc("team_portal",{action:"read"})).team.pending[0].id;
    const team=(await room()).team;
    const draft={action:"save",team,project:"Example",idea:"Library",link:"https://example.test",version:0};
    expect((await room(draft)).draft.version).toBe(1);
    await as(4);
    await expect(room(draft)).rejects.toThrow(/forbidden/);
    await rpc("team_portal",{...payload,action:"accept",id:invite});
    await expect(room(draft)).rejects.toThrow(/conflict/);
    await expect(room({...draft,version:1,team:crypto.randomUUID()})).rejects.toThrow(/conflict/);
    expect((await room({...draft,version:1})).draft.version).toBe(2);
    await as(1,"aal1");
    await expect(desk()).rejects.toThrow(/forbidden/);
    await as(1);
    await expect(roster("workbook")).rejects.toThrow(/forbidden/);
    await expect(desk()).rejects.toThrow(/forbidden/);
    await as(3);
    const index=await desk();
    expect(index.summary).toEqual({members:2,teams:1,incomplete:1,waiting:1});
    expect(index.tracks).toEqual({Create:1});
    expect(index.colleges).toEqual({IPEC:1});
    expect((await desk("list",{page:1})).rows).toEqual([]);
    expect((await desk("list",{query:"unknown"})).matches).toEqual(0);
    const edit={id:index.rows[0].id,previous:"submitted",status:"waitlisted"};
    await desk("review",edit);
    await expect(desk("review",edit)).rejects.toThrow(/conflict/);
    await as(1);
    await expect(desk("export")).rejects.toThrow(/forbidden/);
    await expect(desk("pause")).rejects.toThrow(/forbidden/);
    await as(2);
    await expect(roster("workbook")).rejects.toThrow(/forbidden/);
    await expect(desk("publish",{audience:"leaders",message:"Forbidden"})).rejects.toThrow(/forbidden/);
    await as(3);
    await desk("publish",{audience:"leaders",message:"Check your roster"});
    await as(2);
    await expect(desk("export")).rejects.toThrow(/forbidden/);
    await as(4);
    expect((await room()).notices).toHaveLength(0);
    await as(0);
    expect((await room()).notices).toHaveLength(1);
    expect((await room()).status).toBe("submitted");
    await as(3);
    const before=await desk();
    expect((await desk("export"))[0].review).toBe("waitlisted");
    await desk("withdraw",{id:before.notices[0].id});
    const [open,close,start,end]=before.dates;
    await expect(desk("schedule",{open,close,start,end})).rejects.toThrow(/pause_first/);
    await desk("pause");
    await desk("schedule",{open,close,start,end});
    expect((await desk()).enabled).toBe(false);
    await as(0);
    expect((await rpc("register_team",payload)).reference).toBe(saved.reference);
    expect((await room()).notices).toHaveLength(0);
    await expect(rpc("team_portal",{action:"edit",team:"Blocked",track:"Create"})).rejects.toThrow(/locked/);
    await run("reset role");
    expect((await db.query("select action from audit_logs where reason is not null")).rows).toHaveLength(6);
    await as(3,"aal1");
    await expect(roster("workbook")).rejects.toThrow(/forbidden/);
    await run(`set app.jwt='{"aal":"aal1","email":"3@example.test","amr":[{"method":"otp"}]}'`);
    const batch=await roster("workbook");
    expect(batch[0].people).toHaveLength(3);
    expect(batch[0].people[0]).toMatchObject({leader:true,email:payload.email,phone:payload.phone});
    const change={...edit,status:"confirmed"};
    await expect(roster("decision",change)).rejects.toThrow(/incomplete/);
    await roster("decision",edit);
    await expect(roster("decision",edit)).rejects.toThrow(/conflict/);
    await as(4);
    expect((await room()).status).toBe("waitlisted");
    await run("reset role");
    const audit=await db.query("select after_value from audit_logs where action='roster.export'");
    expect(audit.rows).toEqual([{after_value:{teams:1}}]);
  }finally{await db.close();}
},60000);
