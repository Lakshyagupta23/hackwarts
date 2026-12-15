window.HWJournal = function(scope) {
  "use strict";
  const $=s=>document.querySelector(s);
  const form=$("#project-draft"), board=$("#notices"), status=$("#draft-status");
  const tag=$("#journal .small-cap");
  const hint=document.createElement("p");
  hint.setAttribute("role","status");
  form.before(hint);
  board.replaceChildren($("#notices .room-heading"));
  const list=document.createElement("div");
  board.append(list);
  const load=document.createElement("button");
  load.type="button"; load.className="ink-link";load.textContent="Reload team draft";
  $("#export-draft").after(load);
  const file=document.createElement("input");
  file.type="file";file.accept=".json,application/json";file.hidden=true;
  const importButton=load.cloneNode();
  importButton.textContent="Import draft…";
  load.after(importButton,file);
  importButton.onclick=()=>file.click();
  const fields=["project","idea","link"];
  let context, dirty=false, saving=false, generation=0;
  const values=()=>Object.fromEntries(new FormData(form));
  const date=s=>new Date(s).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})+" IST";
  function assign(draft){
    for(const name of fields)form.elements.namedItem(name).value=draft?.[name]||"";
  }
  file.onchange=async()=>{
    const incoming=file.files[0],active=context;
    file.value="";
    if(!incoming||!active)return;
    try{
      if(incoming.size>16000)throw Error();
      const content=JSON.parse(await incoming.text());
      if(!fields.every(k=>typeof content[k]==="string"&&content[k].length<=form.elements.namedItem(k).maxLength))throw Error();
      if(context!==active||!confirm("Replace the unsaved text for "+active.name+" with this file? Save to share it with the team."))return;
      assign(content);form.oninput();
    }catch{status.textContent="Choose a Hackwarts journal JSON export under 16 KB.";}
  };
  $("#export-draft").onclick=()=>{
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify(values(),null,2)],{type:"application/json"}));
    a.download="Hackwarts-draft.json";a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  };
  async function call(body){
    const response=await fetch("/api/operations",{method:"POST",cache:"no-store",signal:scope.signal,
      headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    if(!response.ok)throw response.status;
    return response.json();
  }
  function clear(){
    context=null;dirty=false;form.hidden=true;form.reset();list.replaceChildren();hint.textContent="";tag.textContent="Team draft";
  }
  clear();
  scope.confirmNavigation=()=>!dirty||confirm("Leave without saving the changes to your team draft?");
  const submissions=HW_CONFIG.SUBMISSIONS ? window.HWSubmissions(scope,()=>context?values():null) : null;
  scope.disposeWith(clear);
  scope.listen(window,"pageshow",e=>{if(e.persisted)location.reload();});
  scope.listen(window,"beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
  form.oninput=()=>{dirty=true;status.textContent="Unsaved changes. Save to share with your team.";};
  form.onsubmit=async e=>{
    e.preventDefault();
    if(!context||saving)return;
    saving=true;form.inert=true;
    const active=context;
    try{
      const result=await call({action:"save",team:context.team,version:context.draft?.version||0,...values()});
      if(context!==active||scope.signal.aborted)return;
      context=result;dirty=false;status.textContent="Saved version "+result.draft.version+". No project submitted.";
      status.scrollIntoView({block:"nearest"});
    }catch(code){
      if(code===403||code===401){clear();hint.textContent="Sign in with an active team account.";return;}
      status.textContent=code===409?"A teammate saved a newer version. Export your edits, then reload the team draft.":
        code===422?"Check the fields and use an https:// link.":"Save could not be confirmed. Export your edits before reloading.";
    }finally{saving=false;form.inert=false;}
  };
  load.onclick=()=>{if(!dirty||confirm("Discard your edits and reload the team draft?")){dirty=false;refresh("journal");}};
  async function refresh(id){
    submissions?.resetPanel();
    const target=id==="journal"?hint:list;
    if(saving)return;
    const n=++generation;
    if(id==="journal")form.hidden=true;
    target.textContent="Loading…";
    try{
      const result=await call({action:"room"});
      if(scope.signal.aborted||n!==generation)return;
      if(context&&context.team!==result.team)clear();
      target.replaceChildren();
      if(id==="notices"){
        for(const notice of result.notices){
          const p=document.createElement("p");
          p.textContent=date(notice.created_at)+" · "+notice.message;list.append(p);
        }
        if(!result.notices.length)list.textContent="No notices for your team yet.";
        const dates=document.createElement("dl");
        ["Registration opens","Registration closes","Event starts","Event ends"].forEach((label,i)=>{
          const dt=document.createElement("dt"),dd=document.createElement("dd");
          dt.textContent=label;dd.textContent=date(result.dates[i]);dates.append(dt,dd);
        });
        list.append(dates);
      }else{
        if(!dirty){
          context=result;assign(result.draft);
          status.textContent=result.draft?"Version "+result.draft.version+" · "+date(result.draft.saved):"Save a team draft here. This does not submit a project.";
        }
        tag.textContent=result.name+" · Shared draft";
        form.hidden=false;
      }
    }catch(code){
      if(n!==generation||scope.signal.aborted)return;
      if(code===401||code===403)clear();
      target.textContent=code===401?"Sign in through Owl Post.":code===403?"Join a team to open this panel.":"Unable to load this panel. Close and retry.";
    }
  }
  return refresh;
};
