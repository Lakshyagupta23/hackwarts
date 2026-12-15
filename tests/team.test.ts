import { expect, test, vi, afterEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import team from "../api/team";

afterEach(()=>{ vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

test("team API requires verified cookies, rejects forged roles and never leaks provider errors",async()=>{
  const origin="https://example.test";
  const request=(body?: object, cookie=true, from=origin)=>new Request(origin+"/api/team",{
    method:body?"POST":"GET",body:body?JSON.stringify(body):undefined,
    headers:{origin:from,"content-type":"application/json",cookie:cookie?"__Host-hw_access=example":""}});
  vi.stubEnv("HACKWARTS_ORIGIN",origin);
  vi.stubEnv("HACKWARTS_AUTH","off");
  vi.stubEnv("SUPABASE_URL","https://example.invalid");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY","fake");
  const mock=vi.fn();
  vi.stubGlobal("fetch",mock);
  expect((await team.fetch(request())).status).toBe(503);
  vi.stubEnv("HACKWARTS_AUTH","on");
  vi.stubEnv("HACKWARTS_REGISTRATION","off");
  expect((await team.fetch(request(undefined,false))).status).toBe(401);
  expect((await team.fetch(request({action:"leave"},true,"https://other.test"))).status).toBe(403);
  expect(mock).not.toHaveBeenCalled();
  const user={id:crypto.randomUUID(),email:"a@example.test",email_confirmed_at:"today"};
  const auth=()=>mock.mockResolvedValueOnce(Response.json(user));
  auth();
  expect((await team.fetch(request({action:"leave"}))).status).toBe(409);
  vi.stubEnv("HACKWARTS_REGISTRATION","on");
  auth();
  expect((await team.fetch(request({action:"leave",actor:user.id}))).status).toBe(422);
  auth();
  mock.mockResolvedValueOnce(Response.json({team:null,invitations:[]}));
  const view=await team.fetch(request());
  expect(view.status).toBe(200);
  expect(view.headers.get("cache-control")).toContain("no-store");
  expect(mock.mock.lastCall![1].headers.get("Authorization")).toBe("Bearer example");
  auth();
  mock.mockResolvedValueOnce(Response.json({code:"P0001",message:"locked",details:"private"},{status:400}));
  const response=await team.fetch(request({action:"renew",id:crypto.randomUUID()}));
  expect(response.status).toBe(409);
  expect(await response.json()).toEqual({error:"locked"});
});

test("rosters, competing invites, renewal, privacy, replacement rollback and deadline",async()=>{
  const db=new PGlite();
  const ids=Array.from({length:7},()=>crypto.randomUUID());
  const email=(n:number)=>"student"+n+"@example.test";
  const exec=(sql:string)=>db.exec(sql);
  const as=(n:number)=>exec("reset role; set role authenticated; set app.uid='"+ids[n]+"'");
  type View={team:null|{name:string;complete:boolean;editable:boolean;leader:boolean;members:{name:string;id:string;leader:boolean}[];pending:{id:string;email:string;expired:boolean}[]};profile:{name:string};invitations:{id:string;team:string}[]};
  const run=async(action="read",args:object={})=>(await db.query<{data:View}>(
    "select public.team_portal($1::jsonb) data",[JSON.stringify({action,...args})])).rows[0]!.data;
  const info={name:"Verified",college:"IPEC",course:"CS",phone:"+919000000001",year:"1st Year"};
  const accept=(id:string)=>run("accept",{id,...info,consent:"on"});
  try {
    await exec(readFileSync("tests/pg-fixture.sql","utf8"));
    for(const f of readdirSync("supabase/migrations").sort()) await exec(readFileSync("supabase/migrations/"+f,"utf8"));
    await exec(readFileSync("tests/pg-open.sql","utf8"));
    for(const [i,id] of ids.entries()) await db.query("insert into auth.users values($1,$2,now())",[id,email(i)]);
    await exec("set role anon");
    await expect(run()).rejects.toThrow(/permission denied/);
    for (const i of [0,1]) {
      await as(i);
      const body={...info,name:"Leader"+i,email:email(i),team:"T"+i,track:"Create",consent:"on",clientToken:crypto.randomUUID(),
        members:[{name:"B",email:email(2)},{name:"C",email:email(i+3)}]};
      await db.query("select public.register_team($1::jsonb)",[JSON.stringify(body)]);
    }
    await as(0);
    const first=(await run()).team!;
    const old=first.pending.find(i=>i.email===email(2))!.id;
    expect(first.complete).toBe(false);
    expect((await run("edit",{team:"T0",track:"Create",size:"4"})).team).toMatchObject({capacity:4});
    const extra=(await run("invite",{name:"Fourth",email:email(6)})).team!.pending.find(i=>i.email===email(6))!;
    await expect(run("edit",{team:"Too small",track:"Create",size:"3"})).rejects.toThrow(/full/);
    expect((await run()).team).toMatchObject({name:"T0",capacity:4});
    await run("cancel",{id:extra.id});
    await run("edit",{team:"T0",track:"Create",size:"3"});
    await expect(run("remove",{id:first.members[0]!.id})).rejects.toThrow(/forbidden/);
    await expect(run("invite",{name:"X",email:email(6)})).rejects.toThrow(/full/);
    await expect(run("leave")).rejects.toThrow(/forbidden/);
    const renewed=await run("renew",{id:old});
    const fresh=renewed.team!.pending.find(i=>i.email===email(2))!.id;
    expect(fresh).not.toBe(old);
    await as(6);
    await expect(accept(fresh)).rejects.toThrow(/unavailable/);
    expect((await run()).invitations).toEqual([]);
    await as(2);
    await expect(accept(old)).rejects.toThrow();
    const invitations=(await run()).invitations;
    await expect(run("accept",{id:fresh,...info,phone:"oops",consent:"on"})).rejects.toThrow(/invalid_phone/);
    expect(invitations).toHaveLength(2);
    const joined=await accept(fresh);
    expect(joined.team!.members).toHaveLength(2);
    expect(joined.team!.pending).toEqual([]);
    expect(JSON.stringify(joined)).not.toContain(email(3));
    await expect(accept(fresh)).rejects.toThrow();
    const other=invitations.find(i=>i.team==="T1")!.id;
    await expect(accept(other)).rejects.toThrow(/already_joined/);
    expect((await run("decline",{id:other})).invitations).toEqual([]);
    await expect(run("edit",{team:"Wrong",track:"Create"})).rejects.toThrow(/forbidden/);
    expect((await run("profile",{...info,name:"Updated",phone:"09000 009999"})).profile).toMatchObject({name:"Updated",phone:"09000009999"});
    await as(3);
    expect(JSON.stringify(await run())).not.toContain("09000009999");
    const last=(await run()).invitations[0]!.id;
    expect((await accept(last)).team!.complete).toBe(true);
    await as(0);
    const member=(await run()).team!.members.find(m=>m.name==="Updated")!;
    await expect(run("replace",{id:member.id,name:"X",email:email(3)})).rejects.toThrow(/duplicate/);
    expect((await run()).team!.complete).toBe(true);
    const replaced=await run("replace",{id:member.id,name:"New",email:email(5)});
    expect(replaced.team!.complete).toBe(false);
    await as(2);
    expect((await run()).team).toBeNull();
    await as(0);
    const pending=replaced.team!.pending[0]!.id;
    await run("cancel",{id:pending});
    const next=(await run("invite",{name:"New",email:email(6)})).team!.pending[0]!.id;
    await exec("reset role; update team_invitations set expires_at=now()-interval '1 day'");
    await as(6);
    await expect(accept(next)).rejects.toThrow(/stale/);
    await as(0);
    const active=(await run("renew",{id:next})).team!.pending[0]!.id;
    await as(6);
    await accept(active);
    expect((await run("leave")).team).toBeNull();
    await as(0);
    const changed=await run("edit",{team:"Updated Team",track:"Beyond"});
    expect(changed.team!.name).toBe("Updated Team");
    await run("remove",{id:changed.team!.members.find(m=>!m.leader)!.id});
    await exec("reset role; update events set closes_at=now()");
    await as(0);
    expect((await run()).team!.editable).toBe(false);
    await expect(run("invite",{name:"Late",email:email(2)})).rejects.toThrow(/locked/);
  } finally {await db.close();}
},50000);
