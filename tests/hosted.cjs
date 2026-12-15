// Test the exact production bundle with controlled schedules and browser sessions.
const {chromium}=require("playwright");
const path=require("node:path"),fs=require("node:fs"),assert=require("node:assert/strict");
const base="https://hackwarts.test",site=path.resolve(process.argv[2]);
(async()=>{
 const browser=await chromium.launch({channel:"chrome"});
 try{
  for(const width of [390,1366]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:"reduce"});
   let live=false,account=false,staff=false;
   const errors=[],posts=[];
   page.setDefaultTimeout(10000);
   page.on("pageerror",e=>errors.push(e.message));
   await page.route("**/*",r=>{
     const u=new URL(r.request().url()),route=u.pathname;
     if(u.origin!==base)return r.abort();
     if(route.startsWith("/api/")){
       const now=Date.now(),at=n=>new Date(now+n*86400000).toISOString();
       if(route==="/api/event")return r.fulfill({json:{slug:"hackwarts-2027",registration_enabled:live,email_sign_in:live,
         opens_at:at(-1),closes_at:at(1),starts_at:at(2),ends_at:at(3)}});
       if(route==="/api/auth"){
         if(r.request().method()==="POST"){
           const {action,code}=r.request().postDataJSON();
           posts.push(action);
           if(action==="send")return r.fulfill({status:202,json:{sent:true}});
           if(action==="verify"&&code==="12345678"){staff=true;return r.fulfill({json:{email:"staff@example.test"}});}
           if(action==="logout"){staff=false;return r.fulfill({json:{revoked:true}});}
         }
         return account?r.fulfill({json:{email:"verified@example.test"}}):r.fulfill({status:401,json:{}});
       }
       if(route==="/api/operations"&&staff)return r.fulfill({json:{admin:true,staff:true,rows:[],matches:0,
         summary:{teams:0,members:0,incomplete:0},tracks:{},colleges:{},dates:[at(1),at(2),at(3),at(4)],notices:[],enabled:false}});
       return r.fulfill({status:route==="/api/receipt"?404:401,json:{}});
     }
     const file=path.join(site,route);
     return fs.existsSync(file)&&fs.statSync(file).isFile()?r.fulfill({path:file}):r.fulfill({status:404});
   });
   const visit=async route=>{
     await page.goto(base+route);
     if(await page.locator(".ride-skip").isVisible())await page.click(".ride-skip");
   };
   await visit("/register.html");
   await page.waitForSelector("#registration-guide");
   assert(!(await page.locator("#reg-form").isVisible()));
   await page.getByText(/Email sign-in is currently unavailable/).waitFor();
   assert(!(await page.locator("[data-account] form").isVisible()));
   assert(await page.evaluate(()=>HW_CONFIG.API_URL==="/api/registrations"&&HW_CONFIG.HOSTED));
   if(process.env.HW_SCREENSHOTS){
     await page.locator("#registration-guide").scrollIntoViewIfNeeded();
     await page.screenshot({path:"dist/live-"+width+".png"});
   }
   await visit("/dashboard.html");
   await page.getByText(/available after sign-in/).waitFor();
   assert.equal(await page.locator("button[data-panel]:visible").count(),0);
   await page.locator('footer a[href="admin.html"]').click();
   await page.waitForURL(base+"/admin.html");
   await page.waitForSelector("#staff-email");
   assert.equal(await page.locator("#step-up,#enroll").count(),0);
   assert(!(await page.locator("#workbook").isVisible()));
   await page.fill("#staff-email [name=email]","staff@example.test");
   await page.click("#staff-email [type=submit]");
   await page.waitForSelector("#code-field");
   assert.equal(posts.pop(),"send");
   assert(await page.locator("#resend").isDisabled());
   await page.fill("#staff-email [name=code]","11111111");
   await page.click("#staff-email [type=submit]");
   await page.getByText(/already used/).waitFor();
   assert.equal(await page.inputValue("#staff-email [name=code]"),"");
   assert.equal(posts.pop(),"verify");
   await page.goto(base+"/admin.html?setup#verify");
   await page.fill("#staff-email [name=email]","staff@example.test");
   await page.click("#have-code");
   await page.fill("#staff-email [name=code]","12345678");
   await page.click("#staff-email [type=submit]");
   await page.waitForSelector("#workbook");
   await page.getByRole("button",{name:"Download all students (.xlsx)"}).waitFor();
   assert.match(await page.innerText("#workbook-scope"),/column headers/);
   assert(await page.locator("#workbook").evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
   assert.equal(posts.pop(),"verify");
   await page.reload();
   await page.waitForSelector("#workbook");
   await page.click("#staff-logout");
   await page.waitForSelector("#staff-email");
   assert(posts.includes("logout"));posts.splice(posts.indexOf("logout"),1);
   live=true;
   await visit("/register.html");
   await page.waitForSelector("[data-account] form");
   assert(!(await page.locator("#reg-form").isVisible()));
   account=true;
   await page.reload();
   await page.waitForSelector("#r-email[readonly]");
   assert.equal(await page.inputValue("#r-email"),"verified@example.test");
   assert(await page.locator("#r-phone").isVisible());
   live=false;
   await page.evaluate(()=>HW_CONFIG.syncEvent());
   assert(!(await page.locator("#reg-form").isVisible()));
   assert(posts.every(x=>x==="refresh"));
   assert.deepEqual(errors,[]);
   console.log(width,"hosted build, paused sign-in, verified access and live closure passed");
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
