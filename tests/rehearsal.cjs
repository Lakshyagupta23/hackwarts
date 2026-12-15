// Run against the disposable rehearsal server only.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {unzipSync,strFromU8}=require("fflate");
const base="http://127.0.0.1:"+(/^879[2-9]$/.test(process.env.HW_REHEARSAL_PORT||"")?Number(process.env.HW_REHEARSAL_PORT):8791);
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
   await page.getByRole("button",{name:"Download all students (.xlsx)"}).waitFor();
   assert.match(await page.innerText("#workbook-scope"),/all pages/);
   assert(await page.locator("#workbook").evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
   await page.click("#windows summary");
   await page.waitForSelector("#rounds form:nth-child(2)");
   assert(await page.inputValue("#rounds [name=open]"));
   await page.click("#windows summary");
   if(process.env.HW_SCREENSHOTS)await page.screenshot({path:"dist/desk-"+width+".png"});
   assert.equal(await page.locator("#entries .entry").count(),6);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.fill("[name=query]","lead0@example.test");
   await page.click("#filter button:first-of-type");
   await page.waitForFunction(()=>document.querySelectorAll("#entries .entry").length===1);
   assert(await page.locator("#entries select[aria-label]").first().isDisabled());
   await page.click("#entries summary");
   await page.locator("#entries").getByText(/919000000000/).waitFor();
   for(const mode of ["teams","students","all"]){
     await page.click('[data-mode="'+mode+'"]');
     await page.fill("#confirm [name=reason]","Synthetic workbook");
     const downloaded=page.waitForEvent("download");
     await page.click("#confirm button:last-of-type");
     const file=await downloaded;
     assert.equal(file.suggestedFilename(),"Hackwarts-"+(mode==="all"?"registrations":mode)+".xlsx");
     const sheets=unzipSync(require("node:fs").readFileSync(await file.path()));
     const book=strFromU8(sheets["xl/workbook.xml"]);
     assert(book.includes('activeTab="0"')&&book.includes('<sheet name="'+(mode==="students"?"Students":"Teams")+'"'));
     const first=strFromU8(sheets["xl/worksheets/sheet1.xml"]);
     assert(first.includes('tabSelected="1"'));
     assert.equal(first.match(/<row /g).length-1,18);
     if(mode!=="students")assert.equal(first.match(/>Team lead</g).length,6);
     if(mode==="all"){
       const rows=n=>strFromU8(sheets["xl/worksheets/sheet"+n+".xml"]).match(/<row /g).length-1;
       assert(book.includes('name="Leaders"'));
       assert.deepEqual([rows(2),rows(3)],[18,6]);
     }else assert(!sheets["xl/worksheets/sheet2.xml"]);
     if(process.env.HW_SCREENSHOTS)await file.saveAs("dist/Hackwarts-sample-"+mode+".xlsx");
   }
   await page.getByText("Common Room notices",{exact:true}).click();
   const message="Rehearsal "+width+" "+Date.now();
   await page.fill("#notice [name=message]",message);
   await page.click("#notice button");
   await page.fill("[name=reason]","Synthetic notice");
   await page.click("#confirm button:last-of-type");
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
   await page.getByRole("button",{name:/Project submissions/}).click();
   const book=page.locator(".submission-book");
   await book.locator("[data-copy]").click();
   assert.equal(await book.locator("[name=project]").inputValue(),"Offline test "+width);
   for(const [key,value] of Object.entries({problem:"Lost notes",solution:"Shared notebook",
     originality:"Versioned illustrated notes",stack:"TypeScript",repository:"https://example.org/repo"}))
     await book.locator("[name="+key+"]").fill(value);
   await book.locator("[data-progress]").filter({hasText:"Saved version"}).waitFor();
   await book.locator("[type=file]").setInputFiles({name:"slides.pdf",mimeType:"application/pdf",
     buffer:Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\nstartxref\n9\n%%EOF\n")});
   await book.locator("[data-download]").waitFor();
   assert(await page.locator(".sheet-content").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await page.locator(".sheet-content").evaluate(el=>el.scrollTop=0);
   if(process.env.HW_SCREENSHOTS)await page.screenshot({path:"dist/submit-"+width+".png"});
   await book.locator("[data-round=final]").click();
   await book.getByText("The final is for confirmed teams.").waitFor();
   await book.locator("[data-round=round1]").click();
   await book.locator("[data-download]").waitFor();
   if(width===390){
     await book.locator("[data-freeze]").click();
     await book.locator("[data-receipt]").waitFor();
     const receipt=(await book.locator("[data-receipt]").innerText()).split("Receipt ")[1];
     assert(receipt);
     assert(await book.locator("[name=project]").evaluate(el=>el.readOnly));
     await page.goto(base+"/admin");
     await page.locator(".entry").filter({hasText:"Midnight"}).getByText("Round 1",{exact:true}).click();
     await page.locator("#snapshot").getByText("Offline test 390").waitFor();
     assert((await page.innerText("#snapshot")).includes(receipt));
     await page.locator("#snapshot a[download]").waitFor();
   }
   await page.goto(base+"/letters");
   assert.equal(await page.locator("iframe").count(),9);
   if(process.env.HW_SCREENSHOTS)await page.screenshot({path:"dist/letters-"+width+".png"});
   assert.deepEqual(errors,[]);
   console.log(width,"admin, notices, shared drafts, submissions and letters passed");
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
