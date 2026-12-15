(() => {
  "use strict";
  const $=selector=>document.querySelector(selector);
  const stages=["submitted","waitlisted","shortlisted","not_selected","confirmed"];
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
    const response=await fetch(command.round?"/api/submissions":"/api/operations",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(command)});
    if(!response.ok){
      const error=(await response.json().catch(()=>({}))).error;
      throw ["incomplete","pause_first"].includes(error)?error:response.status;
    }
    return ["export","workbook"].includes(command.action)?response.blob():response.json();
  }
  async function run(fn){
    if(busy)return;
    busy=true;
    desk.inert=true;
    try{await fn();}
    catch(status){
      if([401,403,503].includes(status)||!ready)desk.hidden=true;
      if(status===401||status===403){
        ready=false;
        $("#staff-email").hidden=status!==401;
        $("#staff-logout").hidden=status!==403;
        if(status===401)showCode(false);
      }
      message.textContent=({
        incomplete:"At least three students must join before a team can be shortlisted or confirmed.",
        pause_first:"Wait for registration to close or pause it before publishing selection results.",
        401:"Sign in with your staff email to open the desk.",
        403:"This account cannot access the desk. Sign out to use a different staff email.",
        409:"The record changed or is locked. Refresh to see the latest version.",
        422:"Check the dates, selection and audit reason.",
        503:"Staff access is currently closed."
      })[status]||"Could not confirm the result. Refresh before trying again.";
      message.scrollIntoView({block:"nearest"});
    }finally{busy=false;desk.inert=false;}
  }
  const rounds={round1:"Round 1",final:"Campus final"};
  async function inspect(row,round){
    const body=$("#project-details");
    body.replaceChildren();
    $("#project-heading").textContent=row.team+" · "+rounds[round];
    let record;
    try{record=await call({action:"inspect",entry:row.id,round});}
    catch(status){
      if(status!==403)throw status;
      message.textContent="You need a review assignment for this team and round. Check your staff session.";
      message.scrollIntoView({block:"nearest"});return;
    }
    if(!record.receipt)add(body,"p","No submission received for this round.");
    else{
      add(body,"small",date(record.submitted_at)+" IST · Version "+record.version+" · Receipt "+record.receipt);
      for(const [key,value] of Object.entries(record.fields)){
        if(!value)continue;
        add(body,"h3",title(key));
        if(["repository","demo","prototype","presentation"].includes(key)&&value.startsWith("https://")){
          const link=add(body,"a",value);
          link.href=value;link.target="_blank";link.rel="noopener noreferrer";
        }else add(body,"p",value);
      }
      if(record.url){
        add(body,"h3","Presentation PDF");
        const link=add(body,"a","Download PDF");
        link.href=record.url;link.download="presentation.pdf";link.rel="noreferrer";link.target="_blank";
        add(body,"small","This link expires in 60 seconds. Reopen the submission for a fresh link.");
      }
    }
    $("#snapshot").showModal();
    $("#snapshot").scrollTop=0;
  }
  async function windows(){
    $("#rounds").replaceChildren();
    for(const [round,label] of Object.entries(rounds)){
      const result=await call({action:"schedule",round});
      const form=add($("#rounds"),"form");
      add(form,"h3",label+" · "+result.received+" submitted");
      const fields=add(form,"div",undefined,"split");
      for(const k of ["open","close"]){
        const input=add(add(fields,"label",title(k)+"s (IST)"),"input");
        input.name=k;input.type="datetime-local";input.required=true;
        const at=result.window?.[k+"s_at"];
        if(at)input.value=new Date(Date.parse(at)+330*60000).toISOString().slice(0,16);
      }
      add(form,"button","Review "+label+" dates");
      form.onsubmit=e=>{
        e.preventDefault();
        const v=values(form),open=v.open+":00+05:30",close=v.close+":00+05:30";
        if(Date.parse(open)>=Date.parse(close)){alert("Choose a closing time after opening.");return;}
        ask("Set "+label+" dates?",date(open)+" to "+date(close)+" IST",{action:"window",round,open,close});
      };
    }
  }
  $("#windows").ontoggle=()=>{if($("#windows").open)run(windows);};
  $("#snapshot").onclose=()=>$("#project-details").replaceChildren();
  async function load(note=""){
    const data=await call({action:"list",...filter,status:""});
    if(data.admin)Object.assign(data,await call({action:"directory",...filter}));
    $("#workbook").hidden=$("#workbook-note").hidden=!data.admin;
    $("#filter input").placeholder=data.admin?"Team, name, email, phone, college or reference":"Team, reference, college or track";
    $("#filter select").hidden=!data.admin;
    $("#selection-note").textContent=data.admin?"Publish manual decisions after registration closes or is paused. Teams see their status in the Common Room. No email is sent.":"";
    $("#role").textContent="HackSphere  ✦  "+(data.admin?"Administrator":data.staff?"Organizer":"Reviewer");
    const stats=$("#numbers");
    stats.replaceChildren();
    for(const [key,label] of Object.entries({teams:"Teams",members:"Joined students",incomplete:"Incomplete rosters"})){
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
      if(data.admin){
        const roster=add(info,"details");
        add(roster,"summary","View roster and contacts");
        for(const p of r.people){
          add(roster,"h3",p.name+" · "+(p.leader?"Leader":p.state));
          add(roster,"div",[p.email,p.phone].filter(Boolean).join(" · "));
          add(roster,"small",[p.college,p.course,p.year].filter(Boolean).join(" · "));
        }
      }
      const controls=add(row,"div",undefined,"line");
      if(data.admin&&r.status!=="cancelled"){
        const select=add(controls,"select");
        select.setAttribute("aria-label","Selection for "+r.team);
        stagesList(select);
        if(!stages.includes(r.status))select.add(new Option(title(r.status),r.status));
        select.value=r.status;
        const save=button(controls,"Publish status",()=>ask("Show this decision to the team?",
          r.team+" · "+title(r.status)+" → "+title(select.value)+"\nThis updates the Common Room immediately.",
          {action:"decision",id:r.id,previous:r.status,status:select.value}));
        save.disabled=true;
        select.disabled=data.enabled && Date.now()<Date.parse(data.dates[1]);
        select.onchange=()=>{save.disabled=select.value===r.status;};
      }
      if(HW_CONFIG.SUBMISSIONS)for(const [round,label] of Object.entries(rounds)){
        button(controls,label,()=>run(()=>inspect(r,round)));
      }
    }
    $("#count").textContent="Page "+(filter.page+1)+" · "+data.matches+" results";
    $("#prev").disabled=!filter.page;
    $("#next").disabled=(filter.page+1)*20>=data.matches;
    $("#export").hidden=!data.admin||!data.rows.length||Boolean(filter.status||filter.query);
    $("#organizer").hidden=!data.staff;
    $("#delivery").hidden=!data.admin&&!data.staff;
    $("#windows").hidden=!data.admin||!HW_CONFIG.SUBMISSIONS;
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
    ready=true;desk.hidden=false;$("#staff-email").hidden=true;$("#staff-logout").hidden=false;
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
        if(command.action==="export"||command.action==="workbook"){
          const a=document.createElement("a");
          a.href=URL.createObjectURL(result);a.download=command.action==="workbook"?"Hackwarts-registrations.xlsx":"hackwarts-page-"+(filter.page+1)+".csv";a.click();
          setTimeout(()=>URL.revokeObjectURL(a.href),10000);
          message.textContent="Export prepared.";
        }else{
          if(command.action==="publish")$("#notice").reset();
          await load("Changes saved.");
          if(command.action==="window")await windows();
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
  const form=$("#staff-email"),email=form.elements.email,code=form.elements.code;
  const resend=$("#resend"),submit=form.querySelector("[type=submit]");
  let timer,until=0;
  function tick(){
    const left=Math.max(0,Math.ceil((until-Date.now())/1000));
    resend.disabled=left>0;
    resend.textContent=left?"Resend in "+left+"s":"Resend code";
    if(!left)clearInterval(timer);
  }
  function showCode(active){
    code.value="";
    code.disabled=$("#code-field").hidden=resend.hidden=$("#change-address").hidden=!active;
    email.readOnly=$("#have-code").hidden=active;
    submit.textContent=active?"Verify and sign in":"Send sign-in code";
    if(active)tick();
  }
  async function auth(body){
    const result=await fetch("/api/auth",{method:"POST",cache:"no-store",
      headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    if(!result.ok)throw result.status;
  }
  function signIn(verify){
    run(async()=>{
      form.inert=true;
      message.textContent=verify?"Verifying your code…":"Requesting a new code…";
      const payload=verify?{action:"verify",email:email.value,code:code.value}:{action:"send",email:email.value};
      code.value="";
      try{await auth(payload);}
      catch(status){
        if(status===429){
          message.textContent="Too many attempts. Please wait a minute before trying again.";
          if(!verify)cooldown();
        }else if(verify&&[401,403,422].includes(status)){
          message.textContent="This code was already used, expired or entered incorrectly. Check the latest email or request a new code.";
        }else message.textContent="Could not reach the sign-in service. Try again shortly.";
        return;
      }finally{form.inert=false;}
      if(!verify){
        showCode(true);cooldown();code.focus();
        message.textContent="If this email has access, a new code is on its way. Check your inbox and spam folder.";
        return;
      }
      clearInterval(timer);form.reset();form.hidden=true;
      history.replaceState(null,"",location.pathname);
      await load();
    });
  }
  function cooldown(){
    until=Date.now()+60000;clearInterval(timer);tick();timer=setInterval(tick,1000);
  }
  form.onsubmit=e=>{e.preventDefault();signIn(!code.disabled);};
  resend.onclick=()=>signIn(false);
  $("#change-address").onclick=()=>{showCode(false);message.textContent="Enter your staff email.";email.focus();};
  $("#have-code").onclick=()=>{
    if(!email.reportValidity())return;
    showCode(true);message.textContent="Enter your latest unused email code.";code.focus();
  };
  $("#staff-logout").onclick=()=>run(async()=>{
    try{await auth({action:"logout"});}
    catch{message.textContent="Sign-out failed. Please try again.";return;}
    location.reload();
  });
  stagesList($("#filter select"));
  for(const s of ["under_review","cancelled"])$("#filter select").add(new Option(title(s),s));
  $("#workbook").onclick=()=>ask("Download all registrations?","Includes private phone numbers, email addresses and academic details for all registered teams. This download is logged.",{action:"workbook"});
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
  window.addEventListener("pagehide",()=>{clearInterval(timer);form.reset();desk.hidden=true;dialog.close();$("#snapshot").close();});
  window.addEventListener("pageshow",e=>{if(e.persisted)location.reload();});
  run(async()=>{
    try{await load();}
    catch(status){
      if(status!==401)throw status;
      await auth({action:"refresh"});
      await load();
    }
  });
})();
