// Isolated rehearsal. No .env loader, provider requests or SMTP transport.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync, mkdirSync, writeFileSync, createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { letter,type Kind } from "../supabase/functions/owl-post/mail";
import { csv } from "../api/operations";

async function start(){
  const db=new PGlite();
  const uid=()=>crypto.randomUUID();
  const port=process.env.HW_REHEARSAL_PORT==="8792"?8792:8791;
  const origin="http://127.0.0.1:"+port;
  const root=path.resolve("dist","rehearsal-"+process.pid+"-"+Date.now());
  mkdirSync(root,{recursive:true});
  execFileSync(process.execPath,["scripts/package.cjs",root]);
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
  await db.query("insert into auth.users values($1,'staff@example.test',now())",[staff]);
  await db.query("insert into event_roles select id,$1,'super_admin' from events",[staff]);
  const names=["Midnight Makers","Quill Collective","The Timekeepers","Orbit Lab","Paper Dragons","Lantern Code"];
  for(let i=0;i<names.length;i++){
    const leader=i===0?member:uid(),email="lead"+i+"@example.test";
    await db.query("insert into auth.users values($1,$2,now())",[leader,email]);
    await db.exec(`set app.uid='${leader}'`);
    await db.query("select public.register_team($1)",[JSON.stringify({name:"Test leader",email,team:names[i],clientToken:uid(),
      track:["Create","Innovate","Automate","Beyond"][i%4],course:"CS",year:"1st Year",consent:"on",college:["North College","Lake College","Hill College"][i%3],
      members:[1,2].map(j=>({name:"Student "+j,email:"student"+i+j+"@example.test"}))})]);
    for(let j=1;j<=i%3;j++){
      const student=uid(),address="student"+i+j+"@example.test";
      await db.query("insert into auth.users values($1,$2,now())",[student,address]);
      await db.exec(`set app.uid='${student}'`);
      await db.query("select public.team_portal(jsonb_build_object('id',invite_id,'action','accept','name','Student','college','College','course','CS','year','1st Year','consent','on')) from team_invitations where email=$1",[address]);
    }
  }
  await db.exec(`update registrations set created_at=created_at-interval '1 day'
    from auth.users u where u.id=leader_id and u.email like 'lead1%'`);
  const handlers:Record<string,string>={mail:"mail_support",retry:"mail_support",bounce:"mail_support",room:"common_room",save:"common_room",team:"team_portal"};
  const types:Record<string,string>={html:"text/html",js:"text/javascript",css:"text/css",woff2:"font/woff2",avif:"image/avif",webp:"image/webp",png:"image/png",svg:"image/svg+xml",mp4:"video/mp4",mp3:"audio/mpeg"};
  createServer(async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    const json=(body:unknown,status=200)=>{res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(body));};
    try{
      if(req.headers.host!=="127.0.0.1:"+port || (req.method==="POST"&&req.headers.origin!==origin))return json({},403);
      const route=new URL(req.url||"/",origin).pathname;
      if(route==="/api/auth")return json({email:"lead0@example.test"});
      if(route==="/api/receipt")return json({},404);
      if(route==="/api/operations"||route==="/api/team"){
        let raw="";
        for await(const part of req){raw+=part;if(raw.length>16384)return json({},413);}
        const input=JSON.parse(raw||'{"action":"read"}');
        const rpc=route==="/api/team"?"team_portal":Object.hasOwn(handlers,input.action)?handlers[input.action]!:"event_desk";
        const actor=rpc==="common_room"||rpc==="team_portal"?member:staff;
        const data=await db.transaction(async tx=>{
          await tx.exec(`set local role authenticated;set local app.uid='${actor}';set local app.jwt='{"aal":"aal2"}'`);
          return (await tx.query<{value:any}>("select public."+rpc+"($1) as value",[JSON.stringify(input.action==="mail"?{action:"list"}:input)])).rows[0]!.value;
        });
        if(input.action==="export"){res.writeHead(200,{"Content-Type":"text/csv"}).end(csv(data));return;}
        return json(data);
      }
      const name=route==="/"||route==="/admin"?"/admin.html":route==="/letters"?"/letters.html":route;
      const file=path.resolve(root,"."+name);
      if(!file.startsWith(root+path.sep)||!statSync(file,{throwIfNoEntry:false})?.isFile())return json({},404);
      res.setHeader("Content-Type",types[path.extname(file).slice(1)]||"application/octet-stream");
      if(name==="/js/config.js"){res.end(readFileSync(file,"utf8")+'\nHW_CONFIG.AUTH_ENABLED=true;HW_CONFIG.API_URL="/api/registrations";');return;}
      if(name==="/admin.html"||name==="/dashboard.html"){
        res.end(readFileSync(file,"utf8").replace("<main",'<div style="text-align:center;background:#f5d99c;color:#351d12;padding:10px;font:14px sans-serif">Local rehearsal · Synthetic data only &nbsp; <a style="color:inherit;text-decoration:underline" href="/admin">Desk</a> · <a style="color:inherit;text-decoration:underline" href="/dashboard.html">Room</a> · <a style="color:inherit;text-decoration:underline" href="/letters">Emails</a></div><main'));return;
      }
      createReadStream(file).pipe(res);
    }catch(error){json({},(error as {code?:string}).code==="P0001"?409:403);}
  }).listen(port,"127.0.0.1",()=>console.log("Synthetic Hackwarts rehearsal at "+origin+"/admin"));
}
start().catch(e=>{console.error(e.message);process.exitCode=1;});
