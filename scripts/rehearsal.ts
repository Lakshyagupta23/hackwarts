// Isolated rehearsal. No .env loader, provider requests or SMTP transport.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync, mkdirSync, writeFileSync, createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { letter,type Kind,type Job } from "../supabase/functions/owl-post/mail";
import { csv } from "../api/operations";
import {rosterFile} from "../server/roster";
import {registrationPayload} from "../api/registrations";
import {Failure} from "../server/http";
import {submissionCommand,maxBody} from "../api/submissions";
import {cleanup,processFile,InvalidDeck,type Files} from "../supabase/functions/project-files/files";

async function start(){
  const db=new PGlite();
  const uid=()=>crypto.randomUUID();
  const port=/^879[2-9]$/.test(process.env.HW_REHEARSAL_PORT||"")?Number(process.env.HW_REHEARSAL_PORT):8791;
  const origin="http://127.0.0.1:"+port;
  const root=path.resolve("dist","rehearsal-"+process.pid+"-"+Date.now());
  mkdirSync(root,{recursive:true});
  execFileSync(process.execPath,["scripts/package.cjs",root]);
  // Keep the retired project workflow available only to the isolated regression suite.
  if(process.env.HW_TEST_PROJECTS==="yes"){
    const page=path.join(root,"dashboard.html");
    const journal=`              <section class="room-card project" hidden id="journal" aria-labelledby="journal-title">
                <div class="room-heading"><h2 id="journal-title">Project journal</h2><span class="small-cap">Local draft</span></div>
                <form id="project-draft">
                  <label>Project title<input name="project" maxlength="90" placeholder="Give your idea a name"></label>
                  <label>What will your team build?<textarea name="idea" maxlength="2200" rows="4" placeholder="Describe the problem, who it affects and your approach."></textarea></label>
                  <label>Prototype or repository link<input name="link" type="url" placeholder="https://" maxlength="500"></label>
                  <div class="room-actions"><button class="trim">Save draft</button><button type="button" id="export-draft" class="ink-link">Export draft ↓</button></div>
                  <p id="draft-status" role="status">Drafts stay in this browser. Online submissions are closed in this demo.</p>
                </form>
              </section>`;
    const button='<button type="button" data-panel="journal" style="--x:67%;--y:78%">Journal</button>';
    for(const file of ["journal.js","submissions.js"])
      writeFileSync(path.join(root,"js",file),readFileSync(path.join("js",file)));
    writeFileSync(page,readFileSync(page,"utf8")
      .replace('        </nav>',button+'\n        </nav>')
      .replace('<section class="room-card notices"',journal+'\n<section class="room-card notices"')
      .replace('</body>','<script src="js/journal.js"></script><script src="js/submissions.js"></script></body>'));
  }
  const kinds:Kind[]=["receipt","invitation","membership","submission","decision","pass","reminder","certificate","test"];
  for(const kind of kinds){
    const mail=letter({kind,id:uid(),invite:uid(),reference:"HW-"+"A".repeat(32),recipient:"sample@example.test"},"example@gmail.com");
    writeFileSync(path.join(root,kind+".html"),mail.html.replace(/href="https:[^"]+"/g,'href="/letters"'));
  }
  writeFileSync(path.join(root,"letters.html"),'<!doctype html><html lang="en"><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><title>Owl Post previews</title><body style="background:#0d2620;color:#f6dfa9;text-align:center"><h1>Owl Post · Test messages</h1><p>Local preview only · No email sent</p>'+kinds.map(k=>'<iframe style="border:0;width:min(100%,620px);height:560px" title="'+k+'" src="/'+k+'.html"></iframe>').join("")+'</body></html>');
  await db.exec(readFileSync("tests/pg-fixture.sql","utf8"));
  for(const f of readdirSync("supabase/migrations").sort())await db.exec(readFileSync("supabase/migrations/"+f,"utf8"));
  await db.exec(readFileSync("tests/pg-open.sql","utf8"));
  const staff=uid(),member=uid();
  const actors=new Map([["lead0",member]]);
  for(const who of ["leader","second","third"]){
    const id=uid();actors.set(who,id);
    await db.query("insert into auth.users values($1,$2,now())",[id,who+"@example.test"]);
  }
  await db.query("insert into auth.users values($1,'staff@example.test',now())",[staff]);
  await db.query("insert into event_roles select id,$1,'super_admin' from events",[staff]);
  const names=["Midnight Makers","Quill Collective","The Timekeepers","Orbit Lab","Paper Dragons","Lantern Code"];
  for(let i=0;i<names.length;i++){
    const leader=i===0?member:uid(),email="lead"+i+"@example.test";
    await db.query("insert into auth.users values($1,$2,now())",[leader,email]);
    await db.exec(`set app.uid='${leader}'`);
    await db.query("select public.register_team($1)",[JSON.stringify({name:"Test leader "+i,phone:"+91900000000"+i,email,team:names[i],clientToken:uid(),
      track:["Create","Innovate","Automate","Beyond"][i%4],course:"CS",year:"1st Year",consent:"on",college:["North College","Lake College","Hill College"][i%3],
      members:[1,2].map(j=>({name:"Student "+j,phone:"+9190000001"+i+j,college:"College",course:"CS",year:"1st Year",email:"student"+i+j+"@example.test"}))})]);
  }
  await db.exec(`update registrations set created_at=created_at-interval '1 day'
    from auth.users u where u.id=leader_id and u.email like 'lead1%'`);
  const handlers:Record<string,string>={directory:"roster_desk",workbook:"roster_desk",decision:"roster_desk",mail:"mail_support",retry:"mail_support",bounce:"mail_support",room:"common_room",save:"common_room",team:"team_portal"};
  await db.exec(`insert into hw_private.submission_windows select id,'round1',now()-interval '1 day',now()+interval '1 day' from events;
    insert into hw_private.submission_windows select id,'final',now()+interval '2 days',now()+interval '3 days' from events`);
  const decks=new Map<string,Uint8Array>();
  const links=new Map<string,{id:string;expires:number}>();
  async function project(command:Record<string,unknown>){
    const actor=["inspect","window","schedule"].includes(String(command.action))?staff:member;
    return db.transaction(async tx=>{
      await tx.exec(`set local role authenticated;set local app.uid='${actor}';set local app.jwt='{"aal":"aal2"}'`);
      return (await tx.query<{v:Record<string,unknown>}>("select public.project_portal($1) v",[JSON.stringify(command)])).rows[0]!.v;
    });
  }
  const storage:Files={
    authorize:command=>project({...command}),
    maintain:async(op,id)=>(await db.query<{v:unknown}>("select public.deck_maintenance($1,$2) v",[op,id])).rows[0]!.v,
    async put(id,bytes){decks.set(id,bytes);},
    async sign(id,seconds){
      const token=uid();
      links.set(token,{id,expires:Date.now()+seconds*1000});
      setTimeout(()=>links.delete(token),seconds*1000).unref();
      return origin+"/files/"+token;
    },
    async remove(id){decks.delete(id);}
  };
  const types:Record<string,string>={html:"text/html",js:"text/javascript",css:"text/css",woff2:"font/woff2",avif:"image/avif",webp:"image/webp",png:"image/png",svg:"image/svg+xml",mp4:"video/mp4",mp3:"audio/mpeg"};
  createServer(async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    const json=(body:unknown,status=200)=>{res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(body));};
    try{
      if(req.headers.host!=="127.0.0.1:"+port || (req.method==="POST"&&req.headers.origin!==origin))return json({},403);
      const route=new URL(req.url||"/",origin).pathname;
      const identity=req.headers.cookie?.match(/(?:^|; )rehearsal=(\w+)/)?.[1]||"lead0";
      const who=actors.has(identity)?identity:"lead0",student=actors.get(who)!;
      if(route==="/inbox"){
        // Only show current jobs for the selected simulated address. No SMTP or external links.
        const messages=await db.query<Job>(`
          select j.id,j.kind,$1::text recipient,r.reference,i.invite_id invite
          from hw_private.email_jobs j
          left join public.registrations r on j.kind='receipt' and r.id=j.source_id
          left join public.team_invitations i on j.kind='invitation' and i.invite_id=j.source_id and i.expires_at>now()
          left join public.team_members m on j.kind='membership' and m.member_id=j.source_id
          where j.recipient_hash=sha256(convert_to($1,'UTF8')) and (r.id is not null or i.invite_id is not null or m.member_id is not null)
          order by j.created_at desc`,[who+"@example.test"]);
        const previews=messages.rows.map(job=>letter(job,"example@gmail.com").html.split(/<body[^>]*>/)[1]!
          .split("</body>")[0]!.replaceAll("https://hackwarts-cyan.vercel.app",""));
        res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rehearsal inbox</title><body style="background:#112721;color:#ffe9c4;text-align:center;font-family:Georgia"><h1>Owl Post</h1><p>Local inbox · '+who+'@example.test · No emails sent</p><a style="color:inherit" href="/dashboard.html">Common Room</a>'+(previews.join("")||"<p>No active messages.</p>")+"</body></html>");
        return;
      }
      if(route.startsWith("/as/")&&actors.has(route.slice(4))){
        const next=route.slice(4);
        res.writeHead(303,{"Set-Cookie":"rehearsal="+next+"; Path=/; HttpOnly; SameSite=Strict",
          Location:next==="leader"?"/register.html":"/dashboard.html"}).end();return;
      }
      if(route.startsWith("/files/")){
        const link=links.get(route.slice(7));
        if(!link||link.expires<=Date.now()||!decks.has(link.id))return json({},404);
        res.writeHead(200,{"Content-Type":"application/pdf","Content-Disposition":"attachment; filename=Hackwarts-presentation.pdf","X-Content-Type-Options":"nosniff"}).end(decks.get(link.id));
        return;
      }
      if(route==="/api/submissions"){
        if(req.method!=="POST")return json({},405);
        let raw="";
        req.setEncoding("utf8");
        for await(const part of req){raw+=part;if(raw.length>maxBody)return json({},413);}
        const parsed=submissionCommand.safeParse(JSON.parse(raw));
        if(!parsed.success)return json({error:"invalid_input"},422);
        const command=parsed.data;
        try{
          const result=["upload","download","inspect"].includes(command.action)?
            await processFile(command,storage):await project(command);
          if(command.action==="upload")await cleanup(storage);
          return json(result);
        }catch(e){
          if(e instanceof InvalidDeck)return json({error:"invalid_input"},422);
          const {message,code}=e as {message:string;code:string};
          if(code==="P0001")return json({error:message},409);
          if(code==="42501")return json({error:"forbidden"},403);
          return json({error:"invalid_input"},422);
        }
      }
      if(route==="/api/auth")return json({email:who+"@example.test"});
      if(route==="/api/receipt"){
        const receipt=(await db.query("select reference,status from registrations where leader_id=$1",[student])).rows[0];
        return receipt?json(receipt):json({},404);
      }
      if(route==="/api/operations"||route==="/api/team"||route==="/api/registrations"){
        if(req.method!=="POST"&&!(req.method==="GET"&&route==="/api/team"))return json({},405);
        let raw="";
        for await(const part of req){raw+=part;if(raw.length>480000)return json({},413);}
        const input=route==="/api/registrations"?registrationPayload(JSON.parse(raw),who+"@example.test"):JSON.parse(raw||'{"action":"read"}');
        const rpc=route==="/api/registrations"?"register_team":route==="/api/team"?"team_portal":Object.hasOwn(handlers,input.action)?handlers[input.action]!:["list","export","review","pause","schedule","publish","withdraw"].includes(input.action)?"event_desk":"admin_tools";
        const actor=["common_room","team_portal","register_team"].includes(rpc)?student:staff;
        const data=await db.transaction(async tx=>{
          await tx.exec(`set local role authenticated;set local app.uid='${actor}';set local app.jwt='{"aal":"aal2"}'`);
          return (await tx.query<{value:any}>("select public."+rpc+"($1) as value",[JSON.stringify(input.action==="mail"?{action:"list"}:input)])).rows[0]!.value;
        });
        if(input.action==="workbook"){
          const response=rosterFile(data,input.mode);
          res.writeHead(200,Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));return;
        }
        if(input.action==="export"){res.writeHead(200,{"Content-Type":"text/csv"}).end(csv(data));return;}
        return json(data);
      }
      const name=route==="/"||route==="/admin"?"/admin.html":route==="/letters"?"/letters.html":route;
      const file=path.resolve(root,"."+name);
      if(!file.startsWith(root+path.sep)||!statSync(file,{throwIfNoEntry:false})?.isFile())return json({},404);
      res.setHeader("Content-Type",types[path.extname(file).slice(1)]||"application/octet-stream");
      if(name==="/js/config.js"){
        const ev=(await db.query<{registration_enabled:boolean;opens_at:Date;closes_at:Date;starts_at:Date;ends_at:Date}>(
          "select registration_enabled,opens_at,closes_at,starts_at,ends_at from events")).rows[0]!;
        const overrides={AUTH_ENABLED:true,API_URL:"/api/registrations",SUBMISSIONS:process.env.HW_TEST_PROJECTS==="yes",
          REG_OPEN:ev.registration_enabled,REG_START:ev.opens_at,REG_DEADLINE:ev.closes_at,
          EVENT_START:ev.starts_at,EVENT_END:ev.ends_at,ROUND1_RESULT_DAY:null,JUDGING_START:null,WINNERS_AT:null};
        res.end(readFileSync(file,"utf8").replace("const c = window.HW_CONFIG;",
          "const c = Object.assign(window.HW_CONFIG,"+JSON.stringify(overrides)+");"));return;
      }
      if(["/admin.html","/dashboard.html","/register.html"].includes(name)){
        const links=[["/admin","Desk"],["/dashboard.html","Room"],["/inbox","My inbox"],["/letters","Templates"],["/as/lead0","Sample team"],
          ["/as/leader","New leader"],["/as/second","Second"],["/as/third","Third"]];
        res.end(readFileSync(file,"utf8").replace("<main",'<div style="text-align:center;background:#f5d99c;color:#351d12;padding:10px;font:14px sans-serif">Local rehearsal · Sample data only · '+who+'@example.test<br>'+
          links.map(([href,label])=>'<a style="color:inherit;text-decoration:underline" href="'+href+'">'+label+'</a>').join(' · ')+
          (name==="/register.html"?"<br>Add second@example.test and third@example.test to your roster":"")+'</div><main'));return;
      }
      createReadStream(file).pipe(res);
    }catch(error){
      if(error instanceof Failure)return json({error:error.code},error.status);
      const {code,message}=error as {code?:string;message?:string};
      if(code==="P0001")return json({error:message},409);
      if(code==="23505")return json({error:"entry_conflict"},409);
      json({error:"invalid_input"},422);
    }
  }).listen(port,"127.0.0.1",()=>console.log("Synthetic Hackwarts rehearsal at "+origin+"/admin"));
}
start().catch(e=>{console.error(e.message);process.exitCode=1;});
