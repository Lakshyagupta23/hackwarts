(() => {
  "use strict";
  const $=selector=>document.querySelector(selector);
  const stages=["submitted","under_review","waitlisted","shortlisted","not_selected"];
  const title=s=>s.charAt(0).toUpperCase()+s.slice(1).replaceAll("_"," ");
  const date=s=>new Date(s).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"});
  const stagesList=select=>stages.forEach(s=>select.add(new Option(title(s),s)));
  const values=form=>Object.fromEntries(new FormData(form));
  const message=$("#message"),desk=$("#desk"),dialog=$("#confirm");
  let filter={page:0,query:"",status:""},busy=false,ready=false;

  function add(parent,tag,text,cls){
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    if(cls)node.className=cls;
    parent.append(node);
    return node;
  }
  function button(parent,label,fn){
    const node=add(parent,"button",label);
    node.type="button";node.onclick=fn;
    return node;
  }
  async function call(command){
    const response=await fetch("/api/operations",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(command)});
    if(!response.ok)throw response.status;
    return command.action==="export"?response.blob():response.json();
  }
  async function run(fn){
    if(busy)return;
    busy=true;
    desk.inert=true;
    try{await fn();}
    catch(status){
      if([401,403,503].includes(status)||!ready)desk.hidden=true;
      if(status===403)$("#step-up").hidden=false;
      message.textContent=({
        401:"Sign in through the Common Room with your staff account.",
        403:"This desk requires a staff role and two-factor verification.",
        409:"The record changed or is locked. Refresh to see the latest version.",
        422:"Check the dates, selection and audit reason.",
        503:"Staff access is currently closed."
      })[status]||"Could not confirm the result. Refresh before trying again.";
      message.scrollIntoView({block:"nearest"});
    }finally{busy=false;desk.inert=false;}
  }
  async function load(note=""){
    const data=await call({action:"list",...filter});
    $("#role").textContent="HackSphere  ✦  "+(data.admin?"Administrator":data.staff?"Organizer":"Reviewer");
    const stats=$("#numbers");
    stats.replaceChildren();
    for(const [key,label] of Object.entries({teams:"Teams",members:"Members",incomplete:"Incomplete rosters",waiting:"Awaiting review"})){
      const box=add(stats,"div");
      add(box,"strong",data.summary[key]);add(box,"span",label);
    }
    $("#insights").replaceChildren();
    for(const [key,label] of [["tracks","Tracks"],["colleges","Top colleges"],["days","Latest active days · IST"]]){
      const box=add($("#insights"),"div");
      add(box,"h3",label);
      const entries=Object.entries(data[key]||{}).sort(([a,n],[b,m])=>key==="days"?b.localeCompare(a):m-n);
      if(!entries.length)add(box,"p","No entries yet.");
      for(const [name,n] of entries)add(box,"div",name+" · "+n);
    }
    $("#entries").replaceChildren();
    if(!data.rows.length)add($("#entries"),"p","No matching applications.");
    for(const r of data.rows){
      const row=add($("#entries"),"div",undefined,"entry"),info=add(row,"div");
      add(info,"strong",r.team+" · "+r.track);
      add(info,"div",r.college+" · "+r.confirmed+"/"+r.size+" members · "+title(r.status));
      add(info,"small",r.reference+" · "+date(r.created)+" IST");
      const controls=add(row,"div",undefined,"line");
      const select=add(controls,"select");
      select.setAttribute("aria-label","Review "+r.team);
      stagesList(select);select.value=r.review;
      const save=button(controls,"Save review",()=>ask("Save private review?",r.team+" · "+title(select.value),
        {action:"review",id:r.id,previous:r.review,status:select.value}));
      save.disabled=true;
      select.disabled=!["submitted","under_review"].includes(r.status);
      select.onchange=()=>{save.disabled=select.value===r.review;};
    }
    $("#count").textContent="Page "+(filter.page+1)+" · "+data.matches+" results";
    $("#prev").disabled=!filter.page;
    $("#next").disabled=(filter.page+1)*20>=data.matches;
    $("#export").hidden=!data.admin||!data.rows.length;
    $("#organizer").hidden=!data.staff;
    if(data.staff){
      $("#gate").textContent=data.enabled?"Registration switch enabled":"Registration paused";
      $("#pause").hidden=!data.enabled;
      $("#dates").replaceChildren();
      const fields=["open","close","start","end"];
      ["Registration opens","Registration closes","Event starts","Event ends"].forEach((label,i)=>{
        const input=add(add($("#dates"),"label",label),"input");
        input.type="datetime-local";input.required=true;input.name=fields[i];
        input.value=new Date(Date.parse(data.dates[i])+330*60000).toISOString().slice(0,16);
        input.readOnly=!data.admin||data.enabled;
      });
      $("#schedule button").hidden=!data.admin||data.enabled;
      $("#published").replaceChildren();
      for(const n of data.notices||[]){
        const row=add($("#published"),"div",undefined,"entry");
        add(row,"div",title(n.audience)+" · "+n.message);
        button(row,"Withdraw",()=>ask("Withdraw this notice?",n.message,{action:"withdraw",id:n.id}));
      }
    }
    ready=true;desk.hidden=false;$("#step-up").hidden=true;
    message.textContent=note;
  }
  function ask(question,preview,command){
    $("#question").textContent=question;
    $("#preview").textContent=preview;
    const form=$("#confirm form");
    form.reset();
    form.onsubmit=e=>{
      e.preventDefault();
      const reason=values(form).reason.trim();
      if(reason.length<5)return;
      dialog.close();
      run(async()=>{
        const result=await call({...command,reason});
        if(command.action==="export"){
          const a=document.createElement("a");
          a.href=URL.createObjectURL(result);a.download="hackwarts-page-"+(filter.page+1)+".csv";a.click();
          setTimeout(()=>URL.revokeObjectURL(a.href),10000);
          message.textContent="Export prepared.";
        }else{
          if(command.action==="publish")$("#notice").reset();
          await load("Changes saved.");
        }
      });
    };
    dialog.showModal();
  }
  async function failures(){
    const issues=await call({action:"mail"});
    $("#failures").replaceChildren();
    if(!issues.length)add($("#failures"),"p","No recorded delivery issues.");
    for(const issue of issues){
      const row=add($("#failures"),"div",undefined,"entry");
      add(row,"div",title(issue.kind)+" · "+issue.state+" · "+date(issue.outcome_at)+" IST");
      if(issue.retryable)button(row,"Retry",()=>{
        if(confirm("Queue this failed message again?"))run(async()=>{await call({action:"retry",id:issue.id});await failures();});
      });
    }
  }
  $("#delivery").ontoggle=()=>{if($("#delivery").open)run(failures);};
  $("#step-up").onsubmit=e=>{
    e.preventDefault();
    const code=$("#step-up input").value;
    e.target.reset();
    run(async()=>{
      const result=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"step_up",code})});
      if(!result.ok){
        message.textContent=result.status===401?"Code expired or incorrect. Try again.":"Verification unavailable. Check your staff account and enrolled authenticator.";
        return;
      }
      await load();
    });
  };
  stagesList($("#filter select"));
  $("#filter").onsubmit=e=>{e.preventDefault();filter={...values(e.target),page:0};run(()=>load());};
  $("#prev").onclick=()=>{filter.page--;run(()=>load());};
  $("#next").onclick=()=>{filter.page++;run(()=>load());};
  $("#export").onclick=()=>ask("Export this page?","The CSV includes only the matching entries on this page.",{action:"export",...filter});
  $("#pause").onclick=()=>ask("Pause registration?","New entries and roster changes will stop. Receipts remain available.",{action:"pause"});
  $("#confirm button").onclick=()=>dialog.close();
  $("#schedule").onsubmit=e=>{
    e.preventDefault();
    const dates=Object.fromEntries(Object.entries(values(e.target)).map(([k,v])=>[k,v+":00+05:30"]));
    ask("Update schedule?",Object.entries(dates).map(([k,v])=>title(k)+" · "+date(v)+" IST").join("\n"),{action:"schedule",...dates});
  };
  $("#notice").onsubmit=e=>{
    e.preventDefault();
    const {audience,message}=values(e.target);
    ask("Publish to "+audience+"?",message,{action:"publish",audience,message});
  };
  window.addEventListener("pagehide",()=>{desk.hidden=true;dialog.close();});
  window.addEventListener("pageshow",e=>{if(e.persisted)location.reload();});
  run(()=>load());
})();
