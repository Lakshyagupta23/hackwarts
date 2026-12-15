import {expect,test} from "vitest";
import {PGlite} from "@electric-sql/pglite";
import {readFileSync,readdirSync} from "node:fs";
import {unzipSync,strFromU8} from "fflate";
import {workbook,type Team} from "../server/roster";

test("before the first registration, Excel opens on Teams and every sheet retains the headers",()=>{
  const files=unzipSync(workbook([]));
  expect(strFromU8(files["xl/workbook.xml"]!)).toContain('activeTab="0"');
  for(const n of [1,2,3]){
    const sheet=strFromU8(files["xl/worksheets/sheet"+n+".xml"]!);
    expect(sheet.match(/<row /g)).toHaveLength(1);
    expect(sheet).toContain("Registration reference");
    if(n===2){
      expect(sheet).toContain('tabSelected="0"');
      for(const label of ["Phone","Name","Email","College","Year","Course / branch"])expect(sheet).toContain(label);
    }
  }
});

test("Excel keeps all five positions and treats formula-like names and phone numbers as text",()=>{
  const data:Team={team:'=2+2 & <team>',track:"Beyond",size:5,reference:"HW-TEST",status:"submitted",
    created:"2026-12-15T20:30:00Z",consent:"registration-v2",people:Array.from({length:5},(_,i)=>({
      leader:i===0,state:"Joined",name:i===4?"Last student":"Test",email:i+"@example.test",phone:"09000000001"
    }))};
  const zip=unzipSync(workbook([data]));
  const sheet=strFromU8(zip["xl/worksheets/sheet1.xml"]!);
  expect(sheet).toContain("=2+2 &amp; &lt;team&gt;");
  expect(sheet).not.toContain("<f>");
  expect(sheet).toContain('mergeCell ref="A2:A6"');
  expect(sheet).toContain('mergeCell ref="K2:K6"');
  expect(sheet.match(/>Team lead</g)).toHaveLength(1);
  expect(sheet.match(/>Team member</g)).toHaveLength(4);
  expect(sheet.match(/<row /g)).toHaveLength(6);
  expect(sheet).toContain("Last student");
  expect(sheet).toContain("09000000001");
  expect(sheet).toContain("2026-12-16 02:00:00");
});

test("team numbers span joined students only, with the lead first and no pending contacts in either standalone file",()=>{
  const base:Team={team:"Map",track:"Create",size:3,reference:"HW-A",status:"submitted",created:"2026-12-15T20:30:00Z",consent:"v2",
    people:[{leader:false,state:"Joined",name:"Member",email:"b@example.test",phone:"09999999999"},
      {leader:false,state:"Pending",name:"Waiting",email:"waiting@example.test"},
      {leader:true,state:"Joined",name:"Lead",email:"a@example.test",phone:"+919123456789"}]};
  for(const mode of ["teams","students"] as const){
    const files=unzipSync(workbook([base,{...base,reference:"HW-B",team:"Stars"}],mode));
    const sheet=strFromU8(files["xl/worksheets/sheet1.xml"]!);
    expect(files["xl/worksheets/sheet2.xml"]).toBeUndefined();
    expect(sheet).not.toContain("waiting@example.test");
    expect(sheet.indexOf("a@example.test")).toBeLessThan(sheet.indexOf("b@example.test"));
    if(mode==="teams"){
      expect(sheet).toMatch(/r="A4"[^>]*><v>2<\/v>/);
      expect(sheet).toContain('mergeCell ref="A4:A5"');
      expect(sheet).toMatch(/r="B2"[^>]*>.*?>Lead<.*?r="C2"[^>]*>.*?>\+919123456789<.*?r="D2"[^>]*>.*?>a@example.test<.*?r="E2"[^>]*>.*?>Team lead</);
    }else expect(sheet).toContain("<autoFilter");
  }
});

test("one export retrieves all 1001 teams and 3003 students across directory pages",async()=>{
  const db=new PGlite();
  try{
    await db.exec(readFileSync("tests/pg-fixture.sql","utf8"));
    for(const f of readdirSync("supabase/migrations").sort())await db.exec(readFileSync("supabase/migrations/"+f,"utf8"));
    await db.exec(readFileSync("tests/pg-open.sql","utf8"));
    const staff=crypto.randomUUID();
    await db.exec(`
      insert into auth.users values('${staff}','staff@example.test',now());
      insert into public.event_roles select id,'${staff}','super_admin' from events;
      create temp table students as select n,gen_random_uuid() as id,((n-1)/3)+1 as team from generate_series(1,3003) n;
      insert into auth.users select id,'user'||n||'@example.test',now() from students;
      insert into profiles(id,full_name,college,course,study_year,phone)
        select id,'Student '||n,'Example College','Science','1st Year','+919000000001' from students;
      insert into teams(event_id,leader_id,name,track,size)
        select e.id,s.id,'Group '||s.team,'Create',3 from students s cross join events e where n%3=1;
      insert into team_members(event_id,team_id,user_id)
        select t.event_id,t.id,s.id from students s join teams t on t.name='Group '||s.team;
      insert into registrations(event_id,team_id,leader_id,client_token,payload_digest,consent_version)
        select event_id,id,leader_id,gen_random_uuid(),'sample','registration-v2' from teams;
      set role authenticated;set app.uid='${staff}';set app.jwt='{"aal":"aal2"}';
    `);
    const batch=(await db.query<{people:Team[]}>(`select public.roster_desk('{"action":"workbook","reason":"Attendance rehearsal"}') as people`)).rows[0]!.people;
    expect(batch).toHaveLength(1001);
    const bytes=workbook(batch);
    const files=unzipSync(bytes);
    const text=strFromU8(files["xl/worksheets/sheet2.xml"]!);
    expect(text.match(/<row /g)).toHaveLength(3004);
    expect(text).toContain("user3003@example.test");
    expect(bytes.byteLength).toBeLessThan(4000000);
  }finally{await db.close();}
},90000);
