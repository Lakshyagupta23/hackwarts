// CI uses an ephemeral PostgreSQL service with a random mapped port.
// Never run the setup against a developer or hosted database.
const {spawn, execFileSync}=require("node:child_process");
const {readdirSync}=require("node:fs");
const {randomUUID}=require("node:crypto");
const assert=require("node:assert/strict");
if(!process.env.PGPORT || process.env.PGHOST!=="127.0.0.1" ||
    process.env.PGDATABASE!=="hw_team_races" || process.env.GITHUB_ACTIONS!=="true")
  throw Error("Only run against the disposable CI service");
const flags=["-X","-v","ON_ERROR_STOP=1","-qAt"];
const psql=(...args)=>execFileSync("psql",[...flags,...args],{encoding:"utf8"}).trim();
const sql=s=>psql("-c",s);
psql("-f","tests/pg-fixture.sql");
for(const file of readdirSync("supabase/migrations").sort())psql("-f","supabase/migrations/"+file);
psql("-f","tests/pg-open.sql");

const uid=Array.from({length:9},()=>randomUUID());
const email=i=>"student"+i+"@example.test";
uid.forEach((id,i)=>sql("insert into auth.users values('"+id+"','"+email(i)+"',now())"));
const as=i=>"set role authenticated;set app.uid='"+uid[i]+"';";
const profile={name:"Example",college:"College",course:"CS",phone:"+919000000001",year:"1st Year",consent:"on"};
function register(i,b,c){
  const data={...profile,email:email(i),track:"Create",team:"Team "+i,clientToken:randomUUID(),
    members:[b,c].map(j=>({...profile,name:"Member",email:email(j)}))};
  sql(as(i)+"select public.register_team('"+JSON.stringify(data)+"')");
}
function add(i,student){
  const request={action:"add_member",email:email(student),...profile};
  return as(i)+"select public.team_portal('"+JSON.stringify(request)+"');";
}
// Compete for one email across teams, then for one remaining seat on the same team.
async function contest(first,second,why){
  const winner=spawn("psql",[...flags,"-c","begin;"+first+"select pg_sleep(2);commit;"],
    {env:{...process.env,PGAPPNAME:"team-race-winner"},stdio:["ignore","ignore","inherit"]});
  const completed=new Promise(resolve=>winner.once("exit",resolve));
  const stop=Date.now()+6000;
  while(sql("select count(*) from pg_stat_activity where application_name='team-race-winner' and wait_event='PgSleep'")!=="1"){
    assert(Date.now()<stop,"first transaction did not reach the race barrier");
    await new Promise(r=>setTimeout(r,40));
  }
  if(why)assert.throws(()=>sql(second),err=>String(err.stderr).includes(why));
  else sql(second);
  assert.equal(await completed,0);
}
(async()=>{
  register(0,2,3);
  register(1,4,5);
  await contest(add(0,6),add(1,6),"duplicate key");
  assert.equal(sql("select count(*) from hw_private.roster_contacts where email='"+email(6)+"'"),"1");
  await contest(add(0,7),add(0,8),"full");
  assert.equal(sql("select count(*) from hw_private.roster_contacts m join teams t on m.team_id=t.id where t.leader_id='"+uid[0]+"'"),"5");
  console.log("Independent PostgreSQL sessions enforced membership and last-seat limits.");
  sql("insert into hw_private.submission_windows select id,'round1',now()-interval '1 hour',now()+interval '1 hour' from events");
  const team=sql("select id from teams where leader_id='"+uid[0]+"'");
  const project=(i,action,version,args={})=>as(i)+"select public.project_portal('"+
    JSON.stringify({action,team,round:"round1",version,...args})+"');";
  const draft={file:null,fields:{project:"Example",problem:"Testing",solution:"Shared editing",originality:"Draft history",
    stack:"JS",repository:"https://example.org/repo",prototype:"",demo:"",presentation:"https://example.org/deck"}};
  await contest(project(0,"save",0,draft),project(0,"save",0,draft),"conflict");
  const freeze=project(0,"freeze",1);
  await contest(freeze,freeze);
  assert.equal(sql("select count(*) from hw_private.submissions"),"1");
  assert.equal(sql("select count(*) from audit_logs where action='submission.round1'"),"1");
  console.log("Concurrent draft checks and duplicate submissions passed.");
})().catch(err=>{ console.error(err);process.exitCode=1; });
