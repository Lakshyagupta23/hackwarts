// Run against the disposable rehearsal server only.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:"+(process.env.HW_REHEARSAL_PORT==="8792"?8792:8791);
(async()=>{
 const browser=await chromium.launch({channel:"chrome"});
 try{
  for(const width of [1366,390]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:"reduce"});
   const errors=[];
   page.setDefaultTimeout(8000);
   page.on("pageerror",e=>errors.push(e.message));
   page.on("dialog",d=>d.accept());
   await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   await page.goto(base+"/admin");
   await page.waitForSelector("#entries .entry");
   if(process.env.HW_SCREENSHOTS)await page.screenshot({path:"dist/desk-"+width+".png"});
   assert.equal(await page.locator("#entries .entry").count(),6);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.fill("[name=query]","Midnight");
   await page.click("#filter button:first-of-type");
   await page.waitForFunction(()=>document.querySelectorAll("#entries .entry").length===1);
   const select=page.locator("#entries select").first();
   const status=await select.inputValue()==="waitlisted"?"under_review":"waitlisted";
   await select.selectOption(status);
   await page.click("#entries button");
   await page.fill("[name=reason]","Synthetic review");
   await page.click("dialog button:last-of-type");
   await page.getByText("Changes saved.").waitFor();
   assert.equal(await select.inputValue(),status);
   await page.getByText("Common Room notices",{exact:true}).click();
   const message="Rehearsal "+width+" "+Date.now();
   await page.fill("[name=message]",message);
   await page.click("#notice button");
   await page.fill("[name=reason]","Synthetic notice");
   await page.click("dialog button:last-of-type");
   await page.locator("#published").getByText(message,{exact:false}).waitFor();
   await page.goto(base+"/dashboard.html");
   if(await page.locator(".ride-skip").isVisible())await page.click(".ride-skip");
   await page.locator('button[data-panel="notices"]').click();
   await page.locator("#notices").getByText(message,{exact:false}).waitFor();
   await page.keyboard.press("Escape");
   await page.locator('button[data-panel="journal"]').click();
   await page.fill("[name=project]","Offline test "+width);
   await page.click("#project-draft button:first-child");
   await page.getByText(/Saved version/).waitFor();
   if(process.env.HW_SCREENSHOTS)await page.screenshot({path:"dist/journal-"+width+".png"});
   await page.keyboard.press("Escape");
   await page.click('button[data-panel="journal"]');
   await page.waitForSelector("[name=project]");
   assert.equal(await page.inputValue("[name=project]"),"Offline test "+width);
   await page.goto(base+"/letters");
   assert.equal(await page.locator("iframe").count(),9);
   if(process.env.HW_SCREENSHOTS)await page.screenshot({path:"dist/letters-"+width+".png"});
   assert.deepEqual(errors,[]);
   console.log(width,"organizer, notices, shared drafts and letters passed");
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
