// Fresh, synthetic local accounts only. Run after the standard rehearsal.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {unzipSync,strFromU8,zipSync,strToU8}=require("fflate");
const base="http://127.0.0.1:"+(/^879[2-9]$/.test(process.env.HW_REHEARSAL_PORT||"")?Number(process.env.HW_REHEARSAL_PORT):8791);
(async()=>{
 const browser=await chromium.launch({channel:"chrome"});
 try{
   const page=await browser.newPage({viewport:{width:390,height:850},reducedMotion:"reduce"});
   page.setDefaultTimeout(10000);
   const errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   page.on("dialog",d=>d.accept());
   await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   async function go(path){
     await page.goto(base+path);
     if(await page.locator(".ride-skip").isVisible())await page.click(".ride-skip");
   }
   await go("/as/leader");
   await page.fill("#r-name","Test Leader");
   await page.waitForSelector("#r-email[readonly]");
   assert.equal(await page.inputValue("#r-email"),"leader@example.test");
   await page.fill("#r-phone","42");
   await page.fill("#r-course","Design");
   await page.fill("#r-college","Sample College");
   await page.selectOption("#r-year",{index:1});
   const next=()=>page.click(".reg-step:visible [data-next]");
   await next();
   await page.waitForSelector("#r-phone[aria-invalid=true]");
   await page.fill("#r-phone","+91 90000 00055");
   await next();
   await page.fill("#r-team","Register & export");
   for(const [i,who] of [[2,"second"],[3,"third"]]){
     await page.fill("#m"+i+"n","Member "+i);
     await page.fill("#m"+i+"e",who+"@example.test");
   }
   await next();
   await page.check("#r-consent");
   const response=page.waitForResponse(r=>r.url().endsWith("/api/registrations"));
   await page.click("#reg-submit");
   assert((await response).ok());
   await page.waitForSelector("#receipt-ref");
   const ref=(await page.innerText("#receipt-ref")).match(/HW-[A-F0-9]{32}/)[0];
   await go("/inbox");
   assert((await page.innerText("body")).includes(ref));
   const box=page.locator("#team");
   for(const who of ["third","second"]){
     await go("/as/"+who);
     await go("/inbox");
     await page.getByText("Review invitation",{exact:true}).click();
     await page.waitForSelector("#team:not([hidden])");
     await box.getByText("Accept invitation",{exact:true}).click();
     for(const [key,value] of Object.entries({name:who,phone:"09000000042",college:"Example",course:"CS"}))
       await box.locator('[name="'+key+'"]').fill(value);
     await box.locator("[name=year]").selectOption("1st Year");
     await box.locator("[name=consent]").check();
     await box.getByText("Join team",{exact:true}).click();
     await box.getByText("Leave team").waitFor();
     await go("/inbox");
     await page.getByText("View your team",{exact:true}).click();
     await page.click('button[data-panel="team"]');
     await box.getByText("Leave team").waitFor();
   }
   await box.getByText("Edit my profile",{exact:true}).click();
   await box.locator("[name=phone]").fill("+91 90000 00888");
   await box.getByText("Save changes",{exact:true}).click();
   await box.getByText(/919000000888/).waitFor();
   await go("/admin");
   const find=async()=>{
     await page.fill("[name=query]","9000000888");
     await page.click("#filter button:first-of-type");
     await page.waitForFunction(()=>document.querySelectorAll("#entries .entry").length===1);
   };
   await find();
   await page.click("#entries summary");
   await page.locator("#entries").getByText(/second@example.test/).waitFor();
   const confirm=async()=>{
     await page.fill("#confirm [name=reason]","Synthetic attendance check");
     await page.click("#confirm button:last-of-type");
   };
   await page.getByText("Registration and schedule",{exact:true}).click();
   await page.click("#pause");await confirm();
   await page.getByText("Registration paused",{exact:true}).waitFor();
   await page.selectOption("#entries select[aria-label]","shortlisted");
   await page.getByText("Publish status",{exact:true}).click();await confirm();
   await page.locator("#entries").getByText(/3\/3 members · Shortlisted/).waitFor();
   await page.click("#workbook");
   const download=page.waitForEvent("download");
   await confirm();
   const file=await download;
   const xlsx=unzipSync(require("node:fs").readFileSync(await file.path()));
   const rows=strFromU8(xlsx["xl/worksheets/sheet1.xml"]);
   assert(rows.includes("Register &amp; export")&&rows.includes("+919000000888")&&rows.includes("Shortlisted"));
   assert(rows.indexOf("second@example.test")<rows.indexOf("third@example.test"));
   if(process.env.HW_SCREENSHOTS)await file.saveAs("dist/Hackwarts-sample.xlsx");
   xlsx["xl/worksheets/sheet1.xml"]=strToU8(rows.replace(">Shortlisted<",">Confirmed<"));
   await page.click("#import summary");
   await page.setInputFiles("#sheet",{name:"choices.xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:Buffer.from(zipSync(xlsx))});
   await page.click("#preview-sheet");
   await page.locator("#changes h3, #changes:not(:empty)").first().waitFor();
   assert.match(await page.innerText("#changes"),/1 change · 0 issues/);
   await page.click("#changes button");await confirm();
   const status=state=>page.locator("#entries").getByText("3/3 members · "+state,{exact:false}).waitFor();
   await status("Confirmed");
   await page.getByText("Cancel registration",{exact:true}).click();await confirm();
   await status("Cancelled");
   await page.getByText("Restore registration",{exact:true}).click();await confirm();
   await status("Confirmed");
   await page.click("#access summary");
   await page.waitForSelector("#admins .entry");
   await page.waitForSelector("#desk:not([inert])");
   await page.fill("#add-admin [name=email]","newadmin@example.test");
   await page.click("#add-admin button");await confirm();
   await page.click("#admins button");await confirm();
   await page.locator("#admins button").waitFor({state:"detached"});
   await page.click("#email-panel summary");
   await page.waitForSelector("#campaigns:not(:empty)");
   await page.waitForSelector("#desk:not([inert])");
   await page.fill("#announce [name=subject]","Practice only");
   await page.fill("#announce [name=message]","Sample announcement.");
   await page.click("#announce button");
   await page.locator("#confirm[open]").waitFor().catch(async e=>{console.error(await page.innerText("#message"),errors);throw e;});
   assert.match(await page.innerText("#question"),/individual emails/);
   await page.click("#confirm button:first-of-type");
   await go("/dashboard.html");
   await page.click('button[data-panel="team"]');
   await box.getByText(/Roster complete · confirmed/).waitFor();
   assert.deepEqual(errors,[]);
   console.log("Registration, two acceptances, profile correction, search, manual selection Excel round trip, restoration, access and email preview verified");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
