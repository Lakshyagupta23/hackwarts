import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { test, expect } from "vitest";

test("clean migrations, RLS, atomic writes and scoped retry recovery", async () => {
  const db = new PGlite();
  const user = crypto.randomUUID(), other = crypto.randomUUID();
  try {
    // Supply only the Auth objects used by the migrations in this isolated database.
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth;
      create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql as $$select current_setting('app.uid',true)::uuid$$;
      create function auth.jwt() returns jsonb language sql as $$select current_setting('app.jwt',true)::jsonb$$;
      grant usage on schema auth to anon,authenticated;
      insert into auth.users values ('${user}','a@example.test',now()), ('${other}','b@example.test',now());
    `);
    for (const name of readdirSync("supabase/migrations").sort())
      await db.exec(readFileSync("supabase/migrations/" + name,"utf8"));
    const payload = {
      clientToken: crypto.randomUUID(), email:"a@example.test", name:"Student A", college:"College",
      course:"CS", phone:"+919000000001",year:"1st Year", team:"Team", track:"Innovate", consent:"on",
      members:[{name:"B",email:"b@example.test"},{name:"C",email:"c@example.test"}].map(p=>({...p,phone:"09000000001",year:"1st Year",course:"CS",college:"College"}))
    };
    const submit = async (body = payload) => (await db.query<{result:{reference:string,replayed:boolean}}>(
      "select public.register_team($1::jsonb) result",[JSON.stringify(body)])).rows[0]!.result;
    const rows = async (sql:string) => (await db.query(sql)).rows;
    await db.exec("set role anon");
    expect(await rows("select slug,registration_enabled from events")).toEqual([{slug:"hackwarts-2027", registration_enabled:false}]);
    await expect(rows("select * from profiles")).rejects.toThrow();
    await expect(submit()).rejects.toThrow(/permission denied/);
    await db.exec(`set role authenticated; set app.uid='${user}'; set app.jwt='{"aal":"aal1"}'`);
    await expect(submit()).rejects.toThrow(/closed/);
    await db.exec(`reset role; update events set opens_at=now()-interval '1 day', closes_at=now()+interval '1 day',
      starts_at=now()+interval '2 days',ends_at=now()+interval '3 days',registration_enabled=true;
      insert into event_roles select id,'${user}','super_admin' from events; set role authenticated`);
    expect(await rows("select role from event_roles")).toHaveLength(0);
    await expect(rows("update event_roles set role='super_admin'")).rejects.toThrow();
    await expect(submit({...payload, email:"wrong@example.test"})).rejects.toThrow(/identity_mismatch/);
    await expect(submit({...payload, members:[payload.members[0]!,payload.members[0]!]})).rejects.toThrow(/invalid_input/);
    expect(await rows("select * from teams")).toHaveLength(0);
    const saved = await submit();
    expect(saved.replayed).toBe(false);
    expect(await submit()).toEqual({...saved,replayed:true});
    await expect(submit({...payload,team:"Changed"})).rejects.toThrow(/conflict/);
    await expect(submit({...payload,clientToken:crypto.randomUUID()})).rejects.toThrow();
    expect(await rows("select reference from registrations")).toEqual([{reference:saved.reference}]);
    expect(await rows("select role from event_roles")).toEqual([{role:"participant"}]);
    await db.exec(`set app.jwt='{"aal":"aal2"}'`);
    expect(await rows("select role from event_roles")).toHaveLength(2);
    await db.exec(`set app.uid='${other}'`);
    for (const table of ["profiles","teams","team_members","event_roles","registrations"])
      expect(await rows("select count(*)::int as n from " + table)).toEqual([{n:0}]);
    await expect(rows("select * from team_invitations")).rejects.toThrow();
    await expect(rows("select * from audit_logs")).rejects.toThrow();
    await db.exec("reset role; update events set closes_at=now()");
    expect(await rows("select * from team_invitations")).toHaveLength(0);
    expect(await rows("select * from hw_private.roster_contacts")).toHaveLength(3);
    expect(await rows("select * from audit_logs")).toHaveLength(1);
    await db.exec("set role authenticated");
    await expect(submit({...payload,email:"b@example.test"})).rejects.toThrow(/closed/);
    await db.exec(`set app.uid='${user}'`);
    expect((await submit()).reference).toBe(saved.reference);
  } finally { await db.close(); }
}, 40000);
