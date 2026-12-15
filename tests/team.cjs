const {chromium}=require("playwright");
const path=require("node:path");
const fs=require("node:fs");
const assert=require("node:assert/strict");
const site=path.resolve(process.argv[2]), base="https://hackwarts.test";
(async()=>{
 const browser=await chromium.launch({channel:"chrome"});
 try {
  for(const width of [390,1366]){
   const tab=await browser.newPage({viewport:{width,height:850}, reducedMotion:"reduce"});
   const errors=[], requests=[];
   const profile={name:"Arun",college:"IPEC",course:"CS",phone:"+919000000001",year:"1st Year"};
   const deadline="2027-01-30T23:59:00+05:30";
   const invitation={id:"a1",team:"Ravens",track:"Create",editable:true,expires:deadline};
   const team={name:"Ravens",track:"Create",capacity:3,editable:true,status:"submitted",complete:false,
     leader:false,members:[{id:"a",name:"Jo",leader:true},{id:"b",name:"Arun",self:true}],pending:[]};
   const view={team:null,profile:null,invitations:[invitation],deadline};
   tab.setDefaultTimeout(9000);
   tab.on("pageerror",e=>errors.push(e.message));
   tab.on("dialog",d=>d.accept());
   await tab.route("**/*",route=>{
     const req=route.request(),url=new URL(req.url());
     if(url.origin!==base)return route.abort();
     if(url.pathname==="/api/auth")return route.fulfill({json:{email:"a@example.test"}});
     if(url.pathname==="/api/receipt")return route.fulfill({status:404,json:{error:"no_receipt"}});
     if(url.pathname==="/api/team"){
       if(req.method()==="POST"){
         const body=req.postDataJSON();
         requests.push(body);
         if(body.action==="accept")Object.assign(view,{team,profile,invitations:[]});
         if(body.action==="invite")team.pending=[{...body,id:"x",expires:deadline,expired:false}];
         if(body.action==="renew")team.pending[0].id="renewed";
         if(body.action==="cancel")team.pending=[];
       }
       return route.fulfill({json:view});
     }
     const file=path.join(site,url.pathname);
     if(!fs.existsSync(file))return route.abort();
     if(url.pathname==="/js/config.js")return route.fulfill({contentType:"application/javascript",
      body:fs.readFileSync(file,"utf8")+'\nHW_CONFIG.AUTH_ENABLED=true; HW_CONFIG.API_URL="/api/registrations";'});
     return route.fulfill({path:file});
   });
   await tab.goto(base+"/dashboard.html#invite=a1");
   if(await tab.locator(".ride-skip").isVisible())await tab.click(".ride-skip");
   const box=tab.locator("#team");
   const click=text=>box.getByText(text,{exact:true}).click();
   await click("Accept invitation");
   for (const k of ["name","phone","college","course"])await box.locator('[name="'+k+'"]').fill(profile[k]);
   await box.locator("[name=year]").selectOption(profile.year);
   await box.locator("[name=consent]").check();
   await click("Join team");
   await box.getByText("Leave team").waitFor();
   assert.equal(requests[0].id,"a1");
   assert.equal(await box.getByText("Invite a teammate").count(),0);
   assert.equal(await tab.locator('[data-panel="pass"]').isVisible(),false);
   assert(!tab.url().includes("invite="));
   team.leader=true;
   team.members[0].self=true;
   team.members[1].self=false;
   await click("Refresh team");
   await click("Invite a teammate");
   const form=box.locator("details[open]");
   await form.locator("[name=name]").fill("Mira");
   await form.locator("[name=email]").fill("mira@example.test");
   await click("Create invitation");
   await click("Renew link");
   await box.getByText("Team updated.").waitFor();
   await click("Cancel invitation");
   await box.getByText("No pending invitations.").waitFor();
   assert.equal(requests.at(-1).id,"renewed");
   team.editable=false;
   await click("Refresh team");
   await box.getByText(/Roster locked/).waitFor();
   assert.equal(await box.getByText("Invite a teammate").count(),0);
   assert(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await tab.keyboard.press("Escape");
   assert.deepEqual(errors,[]);
   console.log(width,"invitation, member and leader controls passed");
   await tab.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
