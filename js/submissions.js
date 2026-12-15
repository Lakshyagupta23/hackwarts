// Authenticated project workspace. The journal remains separate from the reviewed snapshot.
window.HWSubmissions = function(scope, notes) {
  "use strict";
  const journal=document.querySelector("#journal");
  const desk=journal.closest("dialog");
  const scroll=journal.closest(".sheet-content");
  const main=document.createElement("div");
  main.className="submission-book";
  main.hidden=true;
  main.innerHTML=`
    <div class="room-heading"><h2 id="submission-title" tabindex="-1">Project submission</h2>
      <button type="button" class="ink-link" data-back>← Journal</button></div>
    <div class="round-tabs"><button type="button" data-round="round1">Round 1</button>
      <button type="button" data-round="final">Campus final</button></div>
    <p data-window></p>
    <p data-status role="status" tabindex="-1"></p>
    <div class="room-actions" data-recovery hidden><button class="trim" data-reload>Reload latest</button>
      <button class="ink-link" data-export>Export my edits</button></div>
    <div data-receipt hidden></div>
    <form hidden novalidate>
      <div class="draft-tools">
        <button class="ink-link" type="button" data-copy>Copy journal notes</button>
        <select aria-label="Saved versions" data-history></select>
      </div>
      <fieldset><legend>01 &nbsp; Your idea</legend>
        <label>Project title<input name="project" maxlength="120" required></label>
        <label>Problem<textarea name="problem" maxlength="2200" rows="3" required></textarea></label>
        <label>Solution<textarea name="solution" maxlength="2200" rows="3" required></textarea></label>
        <label>What’s original about your work?<textarea name="originality" maxlength="2200" rows="3" required></textarea></label>
        <label>Technology stack<input name="stack" maxlength="500" required></label>
      </fieldset>
      <fieldset><legend>02 &nbsp; Links &amp; presentation</legend>
        <label>Repository<input name="repository" type="url" maxlength="500" placeholder="https://" required></label>
        <label>Prototype (optional)<input name="prototype" type="url" maxlength="500" placeholder="https://"></label>
        <label>Demo video (optional)<input name="demo" type="url" maxlength="500" placeholder="https://"></label>
        <label>Presentation link or PDF<input type="url" name="presentation" maxlength="500" placeholder="https://"></label>
        <label data-upload>Upload a PDF up to 2 MiB<input type="file" accept=".pdf,application/pdf"></label>
        <div class="room-actions">
          <button type="button" class="ink-link" data-download hidden>Download PDF</button>
          <button type="button" class="ink-link" data-remove hidden>Remove PDF</button>
        </div>
      </fieldset>
      <p data-progress role="status"></p>
      <div class="room-actions">
        <button type="button" class="trim" data-save>Save now</button>
        <button type="submit" class="trim" data-freeze>Submit project →</button>
      </div>
    </form>`;
  const launch=document.createElement("button");
  launch.className="trim";
  launch.type="button";
  launch.textContent="Project submissions →";
  journal.querySelector(".room-heading").after(launch);
  const book=document.createElement("div");
  while(journal.firstChild)book.append(journal.firstChild);
  journal.append(book,main);
  const $=selector=>main.querySelector(selector);
  const status=$("[data-status]"), form=$("form"), history=$("[data-history]");
  const progress=$("[data-progress]"),recovery=$("[data-recovery]");
  let current,round="round1",file=null,dirty=false,busy=false,timer,blocked=false,sequence=0,saving;
  const names=["project","problem","solution","originality","stack","repository","prototype","presentation","demo"];
  const fields=()=>Object.fromEntries(names.map(k=>[k,form.elements.namedItem(k).value.trim()]));
  const when=date=>new Date(date).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})+" IST";
  const messages={
    locked:"This round is locked. Export any unsaved edits before reloading.",
    conflict:"A teammate saved a newer draft. Export your edits, then reload the latest version.",
    incomplete:"Complete all required fields and use HTTPS links. Include a presentation link or PDF.",
    forbidden:"You need a verified team account with permission for this action.",
    file_limit:"This round has reached its file limit. Use a presentation link instead.",
    invalid_input:"Check your fields and PDF. Files must be PDFs up to 2 MiB."
  };
  const before=scope.confirmNavigation;
  scope.listen(desk,"cancel",event=>{if(!main.hidden&&busy)event.preventDefault();});
  scope.confirmNavigation=()=>canLeave()&&before();
  scope.listen(window,"beforeunload",e=>{if(dirty||busy){e.preventDefault();e.returnValue=true;}});
  scope.disposeWith(()=>{clearTimeout(timer);sequence++;});
  function canLeave(){return !busy&&(!dirty||confirm("Discard unsaved submission edits? Export them first if needed."));}
  async function call(action,args={}){
    const res=await fetch("/api/submissions",{method:"POST",cache:"no-store",signal:scope.signal,
      headers:{"Content-Type":"application/json"},body:JSON.stringify({action,round,...args})});
    const data=await res.json();
    if(!res.ok)throw new Error(data.error||"unavailable");
    return data;
  }
  function report(error){
    if(scope.signal.aborted)return;
    blocked=true;clearTimeout(timer);
    status.textContent=messages[error.message]||"Could not confirm the result. Reload to check your saved version or receipt.";
    progress.textContent="";recovery.hidden=false;
    $("[data-export]").hidden=!dirty;
    if(error.message==="forbidden"||error.message==="sign_in_required"){
      form.reset();form.hidden=true;current=null;dirty=false;recovery.hidden=true;
    }
    status.focus({preventScroll:true});scroll.scrollTop=0;
  }
  function lock(value){
    busy=value;
    form.inert=value;
    for(const b of main.querySelectorAll("[data-back],[data-round],[data-reload]"))b.disabled=value;
  }
  function attachment(){
    $("[data-download]").hidden=!file||file!==current?.file;
    $("[data-remove]").hidden=!file||!current?.editable;
  }
  function versions(){
    history.replaceChildren(new Option("Version history",""));
    for(const v of current.history||[])history.add(new Option("v"+v.version+" · "+when(v.saved),v.version));
    history.disabled=!current.editable||!current.version;
    history.hidden=!current.editable;
  }
  function assign(data){
    file=data.file??data.file_id??null;
    for(const k of names)form.elements.namedItem(k).value=data.fields?.[k]||"";
    attachment();
  }
  function render(data){
    current=data;dirty=false;blocked=false;progress.textContent="";recovery.hidden=true;
    $("[data-window]").textContent=data.name+" · "+(data.window?
      "Opens "+when(data.window.opens_at)+" · Closes "+when(data.window.closes_at):"Dates to be announced");
    const receipt=$("[data-receipt]");
    receipt.hidden=!data.receipt;
    receipt.textContent=data.receipt?"Submitted "+when(data.submitted_at)+" · Version "+data.version+" · Receipt "+data.receipt:"";
    status.textContent=data.receipt?"Submission received. This version is locked.":!data.eligible?
      "The final is for confirmed teams.":!data.editable?"This round is closed for editing.":
      (data.leader?"Only you can submit for your team.":"Your team leader makes the final submission.")+" Drafts save automatically.";
    form.hidden=!data.editable&&!data.version;
    for(const k of names)form.elements.namedItem(k).readOnly=!data.editable;
    for(const key of ["upload","copy","save"])$("[data-"+key+"]").hidden=!data.editable;
    $("[data-freeze]").hidden=!data.editable||!data.leader;
    assign(data);versions();
    if(data.editable&&data.version)progress.textContent="Saved version "+data.version;
  }
  async function open(next){
    if(!canLeave())return;
    clearTimeout(timer);dirty=false;current=null;sequence++;
    const request=sequence;
    round=next;book.hidden=true;main.hidden=false;form.hidden=true;recovery.hidden=true;
    desk.classList.add("submitting");desk.setAttribute("aria-labelledby","submission-title");
    $("[data-receipt]").hidden=true;$("[data-window]").textContent="";
    for(const b of main.querySelectorAll("[data-round]"))b.setAttribute("aria-pressed",String(b.dataset.round===round));
    status.textContent="Opening your team’s project…";
    scroll.scrollTop=0;$("#submission-title").focus({preventScroll:true});
    lock(true);
    try{const data=await call("read");if(request===sequence)render(data);}
    catch(e){if(request===sequence)report(e);}
    finally{if(request===sequence)lock(false);}
  }
  function resetPanel(){
    if(busy||dirty)return;
    sequence++;clearTimeout(timer);main.hidden=true;book.hidden=false;
    desk.classList.remove("submitting");
    if(!journal.hidden)desk.setAttribute("aria-labelledby","journal-title");
  }
  launch.onclick=()=>open(round);
  $("[data-back]").onclick=()=>{if(canLeave()){dirty=false;resetPanel();scroll.scrollTop=0;launch.focus();}};
  for(const b of main.querySelectorAll("[data-round]"))b.onclick=()=>{if(round!==b.dataset.round)open(b.dataset.round);};
  $("[data-reload]").onclick=()=>open(round);
  $("[data-export]").onclick=()=>{
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify({round,...fields()},null,2)],{type:"application/json"}));
    a.download="Hackwarts-"+round+"-edits.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  };
  function changed(){
    if(!current?.editable)return;
    dirty=true;clearTimeout(timer);
    if(blocked)return;
    progress.textContent="Unsaved changes";
    timer=setTimeout(()=>save(),1100);
  }
  form.oninput=e=>{if(e.target.name)changed();};
  async function save(){
    clearTimeout(timer);
    if(saving)await saving;
    if(blocked||!current?.editable)return false;
    if(!dirty)return true;
    const sent=fields(),snapshot=JSON.stringify(sent),sentFile=file,revision=sequence;
    progress.textContent="Saving…";
    saving=call("save",{team:current.team,version:current.version,fields:sent,file:sentFile}).then(data=>{
      if(sequence!==revision)return false;
      current=data;versions();attachment();
      dirty=snapshot!==JSON.stringify(fields())||sentFile!==file;
      progress.textContent=dirty?"Unsaved changes":"Saved version "+data.version;
      return true;
    }).catch(e=>{if(sequence===revision)report(e);return false;}).finally(()=>{saving=null;});
    return saving;
  }
  $("[data-save]").onclick=()=>save();
  $("[data-copy]").onclick=()=>{
    const source=notes();
    if(!source){status.textContent="Open the journal first to load your notes.";return;}
    if(!confirm("Copy the journal title, idea and link into this draft? Your other fields will stay unchanged."))return;
    if(source.project)form.elements.project.value=source.project;
    if(source.idea)form.elements.solution.value=source.idea;
    if(source.link)form.elements.prototype.value=source.link;
    changed();
  };
  history.onchange=async()=>{
    const version=Number(history.value);history.value="";
    if(!version||version===current.version||blocked||!confirm("Restore version "+version+" as a new draft?"))return;
    lock(true);
    try{
      if(!await save())return;
      const old=await call("history",{team:current.team,version});
      assign(old);changed();await save();
    }catch(e){report(e);}finally{lock(false);}
  };
  $("[data-upload] input").onchange=async e=>{
    const picked=e.target.files[0];e.target.value="";
    if(!picked||busy||blocked)return;
    if(picked.size>2097152||picked.type!=="application/pdf"||!picked.name.toLowerCase().endsWith(".pdf")){
      progress.textContent=messages.invalid_input;return;
    }
    lock(true);
    try{
      if(!await save())return;
      progress.textContent="Uploading presentation…";
      const data=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result.split(",")[1]);reader.onerror=reject;reader.readAsDataURL(picked);
      });
      const result=await call("upload",{team:current.team,mime:picked.type,data});
      file=result.file;changed();await save();
    }catch(e){progress.textContent=messages[e.message]||"Upload interrupted. Choose the same PDF again to retry.";}
    finally{lock(false);}
  };
  $("[data-remove]").onclick=()=>{file=null;attachment();changed();};
  $("[data-download]").onclick=async()=>{
    try{
      const result=await call("download",{file,team:current.team});
      const a=document.createElement("a");a.href=result.url;a.rel="noreferrer";a.download="Hackwarts-presentation.pdf";a.click();
    }catch{progress.textContent="Download unavailable. Try again for a fresh link.";}
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(!current?.leader||!current.editable||busy||blocked)return;
    const draft=fields();
    const invalid=names.find(k=>{
      if(!draft[k])return !["prototype","demo"].includes(k)&&!(k==="presentation"&&file);
      return ["repository","prototype","demo","presentation"].includes(k)&&!/^https:\/\/[A-Za-z0-9][A-Za-z0-9.-]*\.[a-zA-Z]{2,}([/?#][^\s]*)?$/.test(draft[k]);
    });
    if(invalid){form.elements.namedItem(invalid).focus();progress.textContent=messages.incomplete;return;}
    lock(true);
    try{
      if(!await save())return;
      if(!confirm("Submit "+draft.project+" for "+current.name+" ("+(round==="round1"?"Round 1":"Campus final")+", version "+current.version+")? This locks this round for everyone."))return;
      const receipt=await call("freeze",{team:current.team,version:current.version});
      render({...current,...receipt,editable:false});scroll.scrollTop=0;status.focus({preventScroll:true});
    }catch(err){report(err);}finally{lock(false);}
  };
  return {resetPanel};
};
