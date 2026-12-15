// Offline volume and recovery drill. No network clients, hosted credentials or real records.
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {strFromU8,unzipSync} from "fflate";
import {workbook,type Team} from "../server/roster";

async function drill(){
  const count=1000;
  let db=new PGlite();
  const admin=crypto.randomUUID();
  const profile={college:"Example College",course:"Computer Science",year:"1st Year",phone:"+919000000101",consent:"on"};
  const email=(n:number)=>"student"+n+"@example.test";
  const users=Array.from({length:count*3},()=>crypto.randomUUID());
  const signIn=async(id:string,address:string)=>{
    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('app.uid',$1,false),set_config('app.jwt',$2,false)",
      [id,JSON.stringify({aal:"aal1",email:address,amr:[{method:"otp"}]})]);
  };
  const exportTeams=async()=>{
    await signIn(admin,"admin@example.test");
    return (await db.query<{teams:Team[]}>("select public.roster_desk($1) teams",
      [JSON.stringify({action:"workbook",reason:"Offline recovery rehearsal"})])).rows[0]!.teams;
  };
  try{
    await db.exec(readFileSync("tests/pg-fixture.sql","utf8"));
    for(const f of readdirSync("supabase/migrations").sort()){
      if(!f.endsWith(".sql")||f.endsWith("_project_submissions.sql"))continue;
      await db.exec(readFileSync("supabase/migrations/"+f,"utf8"));
    }
    await db.exec(readFileSync("tests/pg-open.sql","utf8"));
    await db.query("insert into auth.users values($1,'admin@example.test',now())",[admin]);
    await db.query("insert into public.event_roles select id,$1,'super_admin' from events",[admin]);
    await db.query("insert into auth.users select id,email,now() from jsonb_to_recordset($1) s(id uuid,email text)",
      [JSON.stringify(users.map((id,i)=>({id,email:email(i)})))]);
    assert.deepEqual(await exportTeams(),[]);
    let replayed=0;
    for(let i=0;i<users.length;i+=3){
      await signIn(users[i]!,email(i));
      const members=[i+1,i+2].map(n=>({name:"Student "+n,email:email(n)}));
      const payload=JSON.stringify({...profile,name:"Leader "+i,email:email(i),team:"Test group "+i,track:"Create",
        size:"3",clientToken:crypto.randomUUID(),members});
      const register=()=>db.query<{entry:{replayed:boolean;reference:string}}>("select public.register_team($1) entry",[payload]);
      const first=(await register()).rows[0]!.entry;
      if(i%30===0){
        const retry=(await register()).rows[0]!.entry;
        assert(retry.replayed && first.reference===retry.reference);
        replayed++;
      }
      for(const j of [i+1,i+2]){
        await db.exec("reset role");
        const invite=(await db.query<{invite_id:string}>("select invite_id from team_invitations where email=$1",[email(j)])).rows[0]!;
        await signIn(users[j]!,email(j));
        await db.query("select public.team_portal($1)",[JSON.stringify({...profile,id:invite.invite_id,action:"accept",name:"Student "+j})]);
      }
      if((i+3)%750===0)console.log(i+3,"students joined");
    }
    const previous=await exportTeams();
    assert.equal(previous.length,count);
    assert.equal(new Set(previous.flatMap(t=>t.people.map(p=>p.email))).size,users.length);
    const before=workbook(previous);
    assert.equal(strFromU8(unzipSync(before)["xl/worksheets/sheet2.xml"]!).match(/<row /g)?.length,users.length+1);
    console.log(count,"teams,",replayed,"duplicate retries,",before.byteLength,"XLSX bytes");
    await db.exec("reset role");
    const queue="select kind,count(*)::int as n from hw_private.email_jobs group by kind order by kind";
    const jobs=(await db.query(queue)).rows;
    assert.deepEqual(jobs,[{kind:"invitation",n:2*count},{kind:"membership",n:2*count},{kind:"receipt",n:count}]);
    console.log("Synthetic outbox",jobs);
    const snapshot=await db.dumpDataDir("none");
    await db.close();
    db=new PGlite({loadDataDir:snapshot});
    assert.deepEqual((await db.query(queue)).rows,jobs);
    const restored=await exportTeams();
    assert.deepEqual(restored,previous);
    await signIn(users[0]!,email(0));
    await assert.rejects(db.query("select public.roster_desk($1)",[JSON.stringify({action:"workbook",reason:"Denied student download"})]),/forbidden/);
    console.log("Restored all registrations, roster fields, references, email queue and export access rules.");
  }finally{if(!db.closed)await db.close();}
}
drill().catch(e=>{console.error(e.message,e.where);process.exitCode=1;});
