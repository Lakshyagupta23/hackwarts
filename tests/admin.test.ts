import {test,expect} from "vitest";
import {readFileSync,readdirSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";

test("super-admin management, corrections, reversible cancellation, decisions and individual email queue",async()=>{
 const db=new PGlite();
 const run=(s:string)=>db.exec(s);
 const ids=Array.from({length:6},()=>crypto.randomUUID());
 const as=(n:number)=>run(`reset role;set role authenticated;set app.uid='${ids[n]}';set app.jwt='{"aal":"aal1","email":"${n}@example.test","amr":[{"method":"otp"}]}'`);
 const rpc=async(fn:string,data:any)=>(await db.query<{r:any}>(`select public.${fn}($1) r`,[JSON.stringify(data)]).catch(e=>{throw new Error(fn+" "+data.action+" "+e.message+" "+e.where)})).rows[0]!.r;
 const act=(action:string,opts:object={})=>rpc("admin_tools",{action,reason:"Private rehearsal",...opts});
 const desk=()=>rpc("event_desk",{action:"list",page:0,status:"",query:""});
 const members={college:"School",course:"Design",year:"2nd Year",phone:"+919123456789"};
 try {
  await run(readFileSync("tests/pg-fixture.sql","utf8"));
  for(const f of readdirSync("supabase/migrations").sort())await run(readFileSync("supabase/migrations/"+f,"utf8"));
  await run(readFileSync("tests/pg-open.sql","utf8"));
  for(const [i,id] of ids.entries())await db.query("insert into auth.users values($1,$2,now())",[id,i+"@example.test"]);
  await run(`insert into public.event_roles select id,'${ids[0]}','super_admin' from events;
    insert into hw_private.login_config(proof_hash) values(sha256(convert_to('test','UTF8')));`);
  for(const role of ['organizer','reviewer','volunteer','judge'])
    await expect(run(`insert into public.event_roles select id,'${ids[1]}','${role}' from events`)).rejects.toThrow();
  await as(1);await expect(act("admins")).rejects.toThrow(/forbidden/);
  await as(0);await expect(act("revoke_admin",{id:ids[0]})).rejects.toThrow(/protected_admin/);
  await act("grant_admin",{email:"1@example.test"});
  expect((await act("admins")).pending).toHaveLength(1);
  await run("reset role;set role anon");
  await expect(run("select public.login_scope('bad','1@example.test')")).rejects.toThrow();
  expect((await db.query("select public.login_scope('test','1@example.test') s")).rows[0]).toEqual({s:"invite"});
  await as(1);expect((await desk()).admin).toBe(true);
  await as(0);await act("revoke_admin",{id:ids[1]});
  await as(1);await expect(desk()).rejects.toThrow(/forbidden/);
  await as(2);
  const payload={...members,team:"Fire",name:"Lead",email:"2@example.test",size:"3",track:"Create",clientToken:crypto.randomUUID(),
    consent:"on",members:[3,4].map(i=>({name:"Member "+i,email:i+"@example.test"}))};
  const saved=await rpc("register_team",payload);
  for(const n of [3,4]){
    await as(n);
    const invite=(await rpc("team_portal",{action:"read"})).invitations[0];
    await rpc("team_portal",{action:"accept",consent:"on",id:invite.id,name:"Member "+n,...members});
  }
  await as(0);
  const id=(await desk()).rows[0].id;
  const fields={...members,name:"Lead"};
  const correction={id,email:payload.email,previous:fields,profile:{...fields,name:"Corrected"}};
  await act("correct",correction);
  await expect(act("correct",correction)).rejects.toThrow(/conflict/);
  await act("cancel_entry",{id,previous:"submitted"});
  expect((await act("recipients",{audience:"members"})).count).toBe(0);
  await act("restore_entry",{id,previous:"cancelled"});
  const rows=[{ref:saved.reference,previous:"submitted",status:"shortlisted"}];
  await expect(act("bulk",{rows})).rejects.toThrow(/pause_first/);
  await rpc("event_desk",{action:"pause",reason:"Review time"});
  const invalid=[...rows,{...rows[0],ref:"HW-"+"F".repeat(32)}];
  await expect(act("bulk",{rows:invalid})).rejects.toThrow(/invalid_batch/);
  await expect(act("bulk",{rows:rows.concat(rows)})).rejects.toThrow(/invalid_batch/);
  expect((await act("preview",{rows}))[0].issue).toBeNull();
  await act("bulk",{rows});
  await expect(act("bulk",{rows})).rejects.toThrow(/invalid_batch/);
  const audience="shortlisted", recipients=await act("recipients",{audience});
  expect(recipients.count).toBe(3);
  const campaign={id:crypto.randomUUID(),audience,subject:"News",message:"Hello everyone",stamp:recipients.stamp};
  await expect(act("announce",{...campaign,stamp:"stale"})).rejects.toThrow(/audience_changed/);
  await act("announce",campaign);
  expect((await act("campaigns"))[0].queued).toBe(3);
  await act("resume");
  expect((await desk()).enabled).toBe(true);
  expect((await act("history")).some((a:any)=>a.action==="admin.bulk")).toBe(true);
  await run("reset role");
  const jobs=(await db.query<{jobs:any[]}>("select public.mail_claim(hw_private.mail_ticket()) jobs")).rows[0]!.jobs;
  expect(jobs).toHaveLength(3);
  expect(jobs[0].announcement).toEqual({subject:"News",body:"Hello everyone"});
  expect(new Set(jobs.map(j=>j.recipient)).size).toBe(3);
 } finally{await db.close();}
},90000);
