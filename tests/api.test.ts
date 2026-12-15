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
test("the private directory determines invite sign-in before public launch",async()=>{
  vi.stubEnv("HACKWARTS_EMAIL_AUTH","off");
  vi.stubEnv("HACKWARTS_STAFF","on");
  vi.stubEnv("HACKWARTS_LOGIN_KEY","fixture-only");
  const body={action:"send",email:user.email};
  api.mockResolvedValueOnce(Response.json("none"));
  expect((await auth.fetch(request(body))).status).toBe(202);
  expect(api).toHaveBeenCalledTimes(1);
  api.mockResolvedValueOnce(Response.json("invite"));
  respond({});
  expect((await auth.fetch(request(body))).status).toBe(202);
  expect(JSON.parse(api.mock.lastCall![1].body)).toEqual({email:user.email,create_user:true});
});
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

test("private organizer sign-in sends only to the designated existing user",async()=>{
  vi.stubEnv("HACKWARTS_EMAIL_AUTH","off");
  vi.stubEnv("HACKWARTS_SETUP_EMAIL",user.email);
  vi.stubEnv("HACKWARTS_STAFF","on");
  const body={action:"verify",email:user.email,code:"12345678"};
  const send={action:"send",email:user.email.toUpperCase()};
  expect((await auth.fetch(request({...body,email:"other@example.test"}))).status).toBe(503);
  expect((await auth.fetch(request({...send,email:"other@example.test"}))).status).toBe(202);
  expect((await auth.fetch(request({action:"enroll"}))).status).toBe(422);
  expect((await auth.fetch(request({action:"step_up",code:"123456"}))).status).toBe(422);
  expect(api).not.toHaveBeenCalled();
  respond({});
  expect((await auth.fetch(request(send))).status).toBe(202);
  expect(JSON.parse(api.mock.lastCall![1].body)).toEqual({email:user.email,create_user:false});
  respond({},429);
  expect((await auth.fetch(request(send))).status).toBe(429);
  respond(session);
  expect((await auth.fetch(request(body))).status).toBe(200);
  expect(String(api.mock.lastCall![0])).toContain("/auth/v1/verify");
  respond({},403);
  expect((await auth.fetch(request(body))).status).toBe(401);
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
    phone:"+919000000001",year:"2nd Year",size:"3",track:"Create",team:"A",m2p:"09200000022",m2c:"College",m2b:"CS",m2y:"1st Year",m3p:"09200000033",m3c:"School",m3b:"IT",m3y:"3rd Year",
    m2n:"B",m2e:"b@example.test",m3n:"C",m3e:"c@example.test",consent:"on"};
  expect((await registrations.fetch(request(data))).status).toBe(401);
  respond(user);
  expect((await registrations.fetch(request({...data,email:"other@example.test"},cookie))).status).toBe(403);
  respond(user);
  expect((await registrations.fetch(request({...data,m2e:data.m3e},cookie))).status).toBe(422);
    for(const phone of ["","00000000","123","1e900000001","+1234567890123456"]){
      respond(user);
      expect((await registrations.fetch(request({...data,phone},cookie))).status).toBe(422);
    }
  for(const bad of [{m3p:"123"},{m2y:""},{m4c:"Hidden"}]){
    respond(user);
    expect((await registrations.fetch(request({...data,...bad},cookie))).status).toBe(422);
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
