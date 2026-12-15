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
  const response=await team.fetch(request({action:"remove_member",id:crypto.randomUUID()}));
  expect(response.status).toBe(409);
  expect(await response.json()).toEqual({error:"locked"});
});

test("only the verified leader can register and edit roster contacts within size and deadline limits",async()=>{
  const db=new PGlite();
  const ids=Array.from({length:7},()=>crypto.randomUUID());
  const email=(n:number)=>"student"+n+"@example.test";
  const exec=(sql:string)=>db.exec(sql);
  const as=(n:number)=>exec("reset role; set role authenticated; set app.uid='"+ids[n]+"'");
  type View={team:null|{name:string;complete:boolean;editable:boolean;capacity:number;members:{name:string;id:string;leader:boolean;email:string;phone:string}[]}};
  const run=async(action="read",args:object={})=>(await db.query<{data:View}>(
    "select public.team_portal($1::jsonb) data",[JSON.stringify({action,...args})])).rows[0]!.data;
  const info={name:"Verified",college:"IPEC",course:"CS",phone:"+919000000001",year:"1st Year"};
  const student=(n:number)=>({...info,email:email(n),name:"Person "+n,consent:"on"});
  try {
    await exec(readFileSync("tests/pg-fixture.sql","utf8"));
    for(const f of readdirSync("supabase/migrations").sort()) await exec(readFileSync("supabase/migrations/"+f,"utf8"));
    await exec(readFileSync("tests/pg-open.sql","utf8"));
    for(const [i,id] of ids.entries()) await db.query("insert into auth.users values($1,$2,now())",[id,email(i)]);
    await exec("set role anon");
    await expect(run()).rejects.toThrow(/permission denied/);
    const register=(i:number,a:number,b:number)=>db.query("select public.register_team($1::jsonb)",[JSON.stringify({
      ...student(i),team:"T"+i,track:"Create",clientToken:crypto.randomUUID(),members:[student(a),student(b)]})]);
    await as(0);
    await register(0,2,3);
    const first=(await run()).team!;
    expect(first.members.map(m=>m.email)).toEqual([0,2,3].map(email));
    expect(first.complete).toBe(true);
    const id=first.members[1]!.id;
    await expect(exec("select * from hw_private.roster_contacts")).rejects.toThrow();
    await expect(run("invite",student(4))).rejects.toThrow(/invalid_input/);
    await expect(run("remove_member",{id})).rejects.toThrow(/full/);
    await expect(run("update_member",{id,...student(2),phone:"oops"})).rejects.toThrow(/invalid_phone/);
    await expect(run("update_member",{id,...student(2),consent:""})).rejects.toThrow(/invalid_input/);
    await expect(run("update_member",{id:first.members[0]!.id,...student(4)})).rejects.toThrow(/stale/);
    await as(2);
    expect((await run()).team).toBeNull();
    await expect(run("accept",{id,...student(2)})).rejects.toThrow(/invalid_input/);
    await expect(run("update_member",{id,...student(4)})).rejects.toThrow(/forbidden/);
    await expect(register(2,4,5)).rejects.toThrow(/duplicate key/);
    await as(1);
    await expect(register(1,2,4)).rejects.toThrow(/duplicate key/);
    await register(1,4,5);
    await expect(run("update_member",{id,...student(6)})).rejects.toThrow(/stale/);
    await as(0);
    await expect(run("update_member",{id,...student(4)})).rejects.toThrow(/duplicate key/);
    expect((await run()).team!.members[1]!.email).toBe(email(2));
    expect((await run("update_member",{id,...student(6)})).team!.members[1]!.email).toBe(email(6));
    await run("add_member",student(2));
    const five=(await run("add_member",student(7))).team!;
    expect(five.capacity).toBe(5);
    await expect(run("add_member",student(8))).rejects.toThrow(/full/);
    expect((await run("remove_member",{id})).team!.members).toHaveLength(4);
    expect((await run("profile",{...info,name:"Leader"})).team!.members[0]!.name).toBe("Leader");
    expect((await run("edit",{team:"Renamed",track:"Beyond"})).team!.name).toBe("Renamed");
    await exec("reset role; update events set closes_at=now()");
    await as(0);
    expect((await run()).team!.editable).toBe(false);
    await expect(run("add_member",student(8))).rejects.toThrow(/locked/);
    await exec("reset role");
    expect((await db.query("select kind from hw_private.email_jobs")).rows).toEqual([{kind:"receipt"},{kind:"receipt"}]);
  } finally {await db.close();}
},60000);
