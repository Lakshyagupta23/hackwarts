// Isolated UI exercise. Never send mail or create a real account.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const site=path.resolve(process.argv[2]);
const base="https://hackwarts.test";
(async()=>{
 const browser=await chromium.launch({channel:"chrome"});
 try {
  for(const width of [390,1366]){
   const tab=await browser.newPage({viewport:{width,height:850},reducedMotion:"reduce"});
   const errors=[];
   let sent=0, signed=false;
   const email="student@example.test";
   tab.setDefaultTimeout(7000);
   tab.on("pageerror",e=>errors.push(e.message));
   await tab.route("**/*",route=>{
    const req=route.request(), url=new URL(req.url());
    if(url.origin!==base) return route.abort();
    if(url.pathname==="/api/auth"){
      const body=req.postDataJSON()||{};
      const answer=(status,json={})=>route.fulfill({status,json});
      if(body.action==="send"){sent++;return answer(202,{sent:true});}
      if(body.action==="verify") signed=body.code==="123456" && body.email===email;
      if(body.action==="logout"){signed=false;return answer(200,{revoked:true});}
      return signed?answer(200,{email}):answer(401);
    }
    const file=path.join(site,url.pathname);
    if(!fs.existsSync(file)) return route.abort();
    if(url.pathname==="/js/config.js")return route.fulfill({contentType:"application/javascript",
      body:fs.readFileSync(file,"utf8")+"\nHW_CONFIG.AUTH_ENABLED=true;"});
    return route.fulfill({path:file});
   });
   await tab.goto(base+"/register.html");
   if(await tab.locator(".ride-skip").isVisible())await tab.click(".ride-skip");
   const box=tab.locator("[data-account]");
   await box.getByText(/Verify your email/).waitFor();
   await box.locator("[name=email]").fill(email);
   await box.getByText("Send sign-in code").click();
   await box.locator("[name=code]").fill("000000");
   assert.equal(await box.locator("[data-resend]").isDisabled(),true);
   await box.getByText("Verify code",{exact:true}).click();
   await box.getByText(/invalid or expired/).waitFor();
   await box.locator("[name=code]").fill("123456");
   await box.getByText("Verify code",{exact:true}).click();
   await box.getByText("Signed in as "+email).waitFor();
   assert.equal(sent,1);
   assert(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await tab.click('.main-nav a[href="dashboard.html"]');
   await tab.waitForSelector("body[data-page=room]");
   await box.getByText("Signed in as "+email).waitFor();
   await box.getByText("Sign out",{exact:true}).click();
   await box.getByText("Signed out.",{exact:true}).waitFor();
   assert.equal(signed,false);
   assert.deepEqual(errors,[]);
   console.log(width,"account sign-in, retry, navigation and logout passed");
   await tab.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
