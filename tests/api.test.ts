import { vi, beforeEach, afterEach, expect, test } from "vitest";
import health from "../api/health";
import ready from "../api/ready";
import auth from "../api/auth";
import registrations from "../api/registrations";
import receipt from "../api/receipt";
import event from "../api/event";
const origin="https://test.hackwarts.invalid";
const user={email:"leader@example.test",id:crypto.randomUUID(),email_confirmed_at:"2026-12-10"};
const session={access_token:"sample.access",refresh_token:"sample.refresh",expires_in:3600,user};
const api=vi.fn();
const respond=(body:object|boolean,status=200)=>api.mockResolvedValueOnce(Response.json(body,{status}));
const request=(body?:object,cookie="",from=origin)=>new Request(origin,{
  method:body?"POST":"GET",headers:{"content-type":"application/json",origin:from,cookie},
  body:body?JSON.stringify(body):undefined
});
beforeEach(()=>{
  vi.stubEnv("HACKWARTS_ORIGIN",origin);
  vi.stubEnv("HACKWARTS_AUTH","on");
  vi.stubEnv("HACKWARTS_EMAIL_AUTH","on");
  vi.stubEnv("HACKWARTS_REGISTRATION","on");
  vi.stubEnv("SUPABASE_URL","https://test.invalid");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY","sample");
  vi.stubGlobal("fetch",api);
});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();api.mockReset();});

test("verified sessions stay independent of the email delivery switch",async()=>{
  vi.stubEnv("HACKWARTS_EMAIL_AUTH","off");
  const send=await auth.fetch(request({action:"send",email:user.email}));
  expect(send.status).toBe(503);
  expect(await send.json()).toEqual({error:"email_sign_in_disabled"});
  expect((await auth.fetch(request({action:"verify",email:user.email,code:"123456"}))).status).toBe(503);
  expect(api).not.toHaveBeenCalled();
  respond(user);
  expect((await auth.fetch(request(undefined,"__Host-hw_access=sample.access"))).status).toBe(200);
});

test("private setup verifies only a pre-issued code for the configured account",async()=>{
  vi.stubEnv("HACKWARTS_EMAIL_AUTH","off");
  vi.stubEnv("HACKWARTS_SETUP_EMAIL",user.email);
  vi.stubEnv("HACKWARTS_STAFF","on");
  const body={action:"verify",email:user.email,code:"12345678"};
  expect((await auth.fetch(request({...body,email:"other@example.test"}))).status).toBe(503);
  expect((await auth.fetch(request({action:"send",email:user.email}))).status).toBe(503);
  expect(api).not.toHaveBeenCalled();
  respond(session);
  expect((await auth.fetch(request(body))).status).toBe(200);
  expect(String(api.mock.lastCall![0])).toContain("/auth/v1/verify");
});

test("staff step-up only uses a verified authenticator and renews HttpOnly cookies",async()=>{
  const step=()=>auth.fetch(request({action:"step_up",code:"123456"},"__Host-hw_access=sample.access"));
  vi.stubEnv("HACKWARTS_STAFF","off");
  expect((await step()).status).toBe(503);
  expect(api).not.toHaveBeenCalled();
  vi.stubEnv("HACKWARTS_STAFF","on");
  const id=crypto.randomUUID(), challenge=crypto.randomUUID();
  respond(user);
  respond({...user,factors:[{id,status:"unverified",factor_type:"totp"}]});
  expect((await step()).status).toBe(403);
  respond(user);
  respond({...user,factors:[{id,status:"verified",factor_type:"totp"}]});
  respond({id:challenge});
  respond(session);
  const verified=await step();
  expect(await verified.json()).toEqual({email:user.email});
  expect(verified.headers.getSetCookie()).toHaveLength(2);
  expect(String(api.mock.lastCall![0])).toContain("/factors/"+id+"/verify");
  expect(JSON.parse(api.mock.lastCall![1].body).challenge_id).toBe(challenge);
});

test("first authenticator setup checks staff eligibility and verifies only that enrollment",async()=>{
  vi.stubEnv("HACKWARTS_STAFF","on");
  const call=(body:object)=>auth.fetch(request(body,"__Host-hw_access=test"));
  const enroll={action:"enroll"},id=crypto.randomUUID(),secret="SAMPLEKEY";
  respond(user);respond(user);respond(false);
  expect((await call(enroll)).status).toBe(403);
  respond(user);respond(user);respond(true);respond({id,totp:{secret}});
  const result=await call(enroll);
  expect(await result.json()).toEqual({id,secret});
  expect(result.headers.get("cache-control")).toContain("no-store");
  const profile={...user,factors:[{id,status:"unverified",factor_type:"totp"}]};
  respond(user);respond(profile);
  expect((await call({action:"step_up",code:"123456",enrollment:crypto.randomUUID()})).status).toBe(403);
  respond(user);respond(profile);respond({id:crypto.randomUUID()});respond(session);
  expect((await call({action:"step_up",code:"123456",enrollment:id})).status).toBe(200);
});

test("health is independent of database availability and enforces method",async()=>{
  expect(await (await health.fetch(request())).json()).toEqual({status:"ok"});
  expect((await health.fetch(request({}))).status).toBe(405);
  respond({details:"internal"},500);
  const down=await ready.fetch(request());
  expect(down.status).toBe(503);
  expect(await down.text()).not.toContain("internal");
  respond([{slug:"hackwarts-2027",title:"Hackwarts",opens_at:"1",closes_at:"2",starts_at:"3",
    ends_at:"4",registration_enabled:true,private:"omitted"}]);
  vi.stubEnv("HACKWARTS_REGISTRATION","off");
  const config=await (await event.fetch(request())).json();
  expect(config.registration_enabled).toBe(false);
  expect(config.private).toBeUndefined();
});
test("disabled and cross-origin writes never contact Supabase",async()=>{
  expect((await auth.fetch(request({action:"send"},"","https://other.invalid"))).status).toBe(403);
  vi.stubEnv("HACKWARTS_AUTH","off");
  expect((await auth.fetch(request({action:"send",email:user.email}))).status).toBe(503);
  vi.stubEnv("HACKWARTS_REGISTRATION","off");
  expect((await registrations.fetch(request({}))).status).toBe(503);
  expect(api).not.toHaveBeenCalled();
});
test("OTP delivery, invalid/reused code, rate limiting and secure sessions",async()=>{
  const send={action:"send",email:user.email};
  const verify={action:"verify",code:"123456",email:user.email};
  expect((await auth.fetch(request({...verify,code:"aa"}))).status).toBe(422);
  respond({});
  expect((await auth.fetch(request(send))).status).toBe(202);
  respond({},429);
  expect((await auth.fetch(request(send))).status).toBe(429);
  respond(session);
  const good=await auth.fetch(request(verify));
  expect(await good.json()).toEqual({email:user.email});
  expect(good.headers.get("cache-control")).toContain("no-store");
  const cookies=good.headers.getSetCookie();
  expect(cookies).toHaveLength(2);
  for(const c of cookies) expect(c).toContain("HttpOnly; Secure; SameSite=Lax; Path=/");
  respond({},403);
  expect((await auth.fetch(request(verify))).status).toBe(401);
  const jar=cookies.map(c=>c.split(";")[0]).join("; ");
  respond(user);
  expect((await auth.fetch(request(undefined,jar))).status).toBe(200);
  respond(session);
  expect((await auth.fetch(request({action:"refresh"},jar))).status).toBe(200);
  respond({});
  const end=await auth.fetch(request({action:"logout"},jar));
  expect(end.headers.getSetCookie().every(v=>v.includes("Max-Age=0"))).toBe(true);
  expect((await auth.fetch(request())).status).toBe(401);
});
test("registration validates identity and members, supports replay and receipt recovery",async()=>{
  const cookie="__Host-hw_access=sample.access";
  const data={clientToken:crypto.randomUUID(),name:"Leader",email:user.email,college:"IPEC",course:"CS",
    phone:"+919000000001",year:"2nd Year",size:"3",track:"Create",team:"A",m2n:"B",m2e:"b@example.test",m3n:"C",m3e:"c@example.test",consent:"on"};
  expect((await registrations.fetch(request(data))).status).toBe(401);
  respond(user);
  expect((await registrations.fetch(request({...data,email:"other@example.test"},cookie))).status).toBe(403);
  respond(user);
  expect((await registrations.fetch(request({...data,m2e:data.m3e},cookie))).status).toBe(422);
    for(const phone of ["","00000000","123","1e900000001","+1234567890123456"]){
      respond(user);
      expect((await registrations.fetch(request({...data,phone},cookie))).status).toBe(422);
    }
  for(const replayed of [false,true]) {
    respond(user);respond({reference:"HW-EXAMPLE",replayed});
    const res=await registrations.fetch(request(data,cookie));
    expect(res.status).toBe(replayed?200:201);
    expect(await res.json()).toEqual({reference:"HW-EXAMPLE"});
  }
  respond(user);respond({code:"23505"},409);
  expect((await registrations.fetch(request(data,cookie))).status).toBe(409);
  respond(user);respond([{reference:"HW-EXAMPLE",status:"submitted",created_at:"today",private:"no"}]);
  expect(await (await receipt.fetch(request(undefined,cookie))).json()).toEqual({
    reference:"HW-EXAMPLE",status:"submitted",createdAt:"today"});
});
