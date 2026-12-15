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
      throw ["incomplete","pause_first","protected_admin","already_admin","schedule_closed","audience_changed","invalid_batch"].includes(error)?error:response.status;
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
        protected_admin:"You cannot remove yourself or the last super admin.",
        already_admin:"This account already has access.",
        schedule_closed:"Update the registration deadline before reopening.",
        audience_changed:"Recipients have changed. Preview your email again.",
        invalid_batch:"A decision is invalid or outdated. Download a fresh workbook and review again.",
        incomplete:"At least three students must be registered before a team can be shortlisted or confirmed.",
        pause_first:"Wait for registration to close or pause it before publishing selection results.",
        401:"Sign in with your admin email to open the portal.",
        403:"This account cannot access the portal. Sign out to use a different admin email.",
        409:"The record changed or is locked. Refresh to see the latest version.",
        422:"Check the dates, selection and audit reason.",
        413:"This import is too large. Import a smaller group of changes.",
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
    $("#workbook-scope").textContent=data.summary.members
      ?"Downloads include all pages, regardless of filters. Use Teams or the complete workbook for shortlisting."
      :"No students have registered yet. You can still download the workbook with column headers.";
    $("#filter input").placeholder=data.admin?"Team, name, email, phone, college or reference":"Team, reference, college or track";
    $("#filter select").hidden=!data.admin;
    $("#selection-note").textContent=data.admin?"Publish manual decisions after registration closes or is paused. Teams see their status in the Common Room. No email is sent.":"";
    $("#role").textContent="HackSphere  ✦  Super admin";
    const stats=$("#numbers");
    stats.replaceChildren();
    for(const [key,label] of Object.entries({teams:"Teams",members:"Registered students",incomplete:"Incomplete rosters"})){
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
    if(!data.rows.length)add($("#entries"),"p",data.summary.teams?"No matching applications.":"Registrations will appear here when the first team submits.");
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
          if(p.state==="Joined")editStudent(roster,r,p);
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
      if(data.admin){
        const cancelled=r.status==="cancelled";
        button(controls,cancelled?"Restore registration":"Cancel registration",()=>ask(
          cancelled?"Restore this registration?":"Cancel this registration?",r.team+" · "+r.reference+"\n"+
            (cancelled?"Reinstate its prior status and keep the same roster.":"Keep the roster for recovery. Block team changes and exclude this team from announcements."),
          {action:cancelled?"restore_entry":"cancel_entry",id:r.id,previous:r.status})).className="subtle";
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
      $("#resume").hidden=data.enabled;
      $("#resume").textContent=Date.now()<Date.parse(data.dates[0])?"Enable scheduled opening":"Reopen registration";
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
  function editStudent(parent,row,student){
    const editor=add(parent,"form",undefined,"edit-student");
    editor.hidden=true;
    const original={};
    for(const [key,label] of Object.entries({name:"Name",phone:"Phone",college:"College",course:"Course / branch",year:"Year of study"})){
      original[key]=student[key]??null;
      const field=add(editor,"label",label);
      const node=add(field,key==="year"?"select":"input");
      if(key==="year")for(const option of ["1st Year","2nd Year","3rd Year","4th Year","Postgraduate"])node.add(new Option(option,option));
      else node.maxLength=key==="phone"?25:180;
      node.name=key;node.required=true;node.value=student[key]||"";
      if(key==="phone")node.type="tel";
    }
    add(editor,"button","Review correction").type="submit";
    const toggle=button(parent,"Edit student",()=>{
      editor.hidden=!editor.hidden;toggle.textContent=editor.hidden?"Edit student":"Discard changes";
      if(!editor.hidden)for(const [k,v] of Object.entries(original))editor.elements.namedItem(k).value=v||"";
    });
    toggle.className="subtle";
    editor.onsubmit=e=>{
      e.preventDefault();
      const profile=values(editor);
      for(const k in profile)profile[k]=profile[k].trim();
      if(!/^[+]?\d{8,15}$/.test(profile.phone.replace(/[ ()-]/g,""))){
        editor.elements.namedItem("phone").focus();message.textContent="Use 8–15 digits for the phone number.";message.scrollIntoView();return;
      }
      const edits=Object.keys(profile).filter(k=>profile[k]!==original[k]);
      if(!edits.length){toggle.click();return;}
      ask("Correct student details?",student.email+" · "+row.team+"\n"+edits.map(k=>title(k)+" · "+(original[k]||"—")+" → "+profile[k]).join("\n"),
        {action:"correct",id:row.id,email:student.email,previous:original,profile});
    };
  }
  const previewBox=$("#changes");
  $("#sheet").onchange=()=>previewBox.replaceChildren();
  $("#preview-sheet").onclick=()=>run(async()=>{
    previewBox.replaceChildren();
    let rows;
    try{rows=await window.readHackwartsDecisions($("#sheet").files[0]);}
    catch(e){previewBox.textContent=e instanceof RangeError||e instanceof TypeError?"Unable to read the workbook. Download a fresh export.":e.message;return;}
    const items=await call({action:"preview",rows});
    const issues=items.filter(r=>r.issue);
    add(previewBox,"h3",items.length+(items.length===1?" change":" changes")+" · "+issues.length+(issues.length===1?" issue":" issues"));
    const results=add(previewBox,"div",undefined,"scroll-preview");
    for(const item of [...issues,...items.filter(r=>!r.issue)]){
      const row=add(results,"div",undefined,item.issue?"issue":"");
      add(row,"strong",item.team||item.ref);
      add(row,"div",title(item.previous)+" → "+title(item.status)+(item.issue?" · "+item.issue:""));
    }
    if(issues.length){add(previewBox,"p","Correct these issues and preview again. No decisions were published.");return;}
    button(previewBox,"Publish "+items.length+(items.length===1?" decision":" decisions"),()=>ask("Publish all decisions?",
      "The Common Room will show the new status for "+items.length+(items.length===1?" team.":" teams.")+" This does not send email.",{action:"bulk",rows}));
  });
  async function admins(){
    const data=await call({action:"admins"}),list=$("#admins");list.replaceChildren();
    for(const account of [...data.active,...(data.pending||[])]){
      const row=add(list,"div",undefined,"entry");
      const person=add(row,"div");
      add(person,"strong",account.email+(account.self?" (you)":""));
      const pending=!!account.expires;
      add(person,"div",pending?(Date.parse(account.expires)<Date.now()?"Expired":"Pending until "+date(account.expires)+" IST"):"Super admin","hint");
      if(!account.self)button(row,pending?"Revoke invitation":"Remove access",()=>ask("Remove administrator access?",
        account.email+" will lose access to the admin portal. Student records will be kept.",{action:pending?"revoke_invite":"revoke_admin",id:account.id}));
    }
  }
  $("#add-admin").onsubmit=e=>{
    e.preventDefault();const address=values(e.target).email.trim().toLowerCase();
    ask("Grant full admin access?",address+" will be able to export student contacts, publish decisions, email participants and manage other admins after verifying this address. Check the spelling carefully.",
      {action:"grant_admin",email:address});
  };
  $("#copy-address").onclick=async e=>{
    const link=new URL("/admin",location.origin).href;
    try{await navigator.clipboard.writeText(link);e.target.textContent="Link copied";}
    catch{e.target.textContent=link;}
  };
  let cursor;
  async function audit(more=false){
    const list=$("#history");
    const rows=await call({action:"history",cursor:more?cursor:undefined});
    if(!more)list.replaceChildren();
    if(!rows.length)add(list,"p",more?"No older activity.":"No activity recorded.");
    for(const item of rows){
      const line=add(list,"article");
      add(line,"strong",title(item.action.replaceAll("."," · "))+" · "+date(item.created_at)+" IST");
      const target=item.status?item.item+" · "+title(item.previous)+" → "+title(item.status):item.summary||item.item;
      add(line,"div",(item.actor_email||"System")+" · "+target);
      if(item.reason)add(line,"p",item.reason,"hint");
    }
    cursor=rows.at(-1)?.cursor;$("#older").hidden=rows.length<40;
  }
  $("#older").onclick=()=>run(()=>audit(true));
  $("#reload-log").onclick=()=>run(()=>audit());
  async function campaigns(){
    const list=$("#campaigns"),data=await call({action:"campaigns"});
    list.replaceChildren();
    if(!data.length)add(list,"p","No announcements queued yet.","hint");
    for(const c of data){
      const row=add(list,"div",undefined,"entry"),info=add(row,"div");
      add(info,"strong",c.subject);
      add(info,"div",date(c.created)+" IST · "+c.sent+" sent · "+c.queued+" queued · "+c.failed+" delivery issues · "+c.cancelled+" cancelled");
      if(c.queued)button(row,"Stop remaining emails",()=>ask("Stop this announcement?",c.subject+" · Messages already in progress may still arrive.",{action:"stop_mail",id:c.id}));
    }
  }
  $("#check-mail").onclick=()=>run(campaigns);
  $("#announce").onsubmit=e=>{
    e.preventDefault();
    const form=e.target,payload=values(form),audience=form.elements.audience.selectedOptions[0].text;
    payload.subject=payload.subject.trim();payload.message=payload.message.trim();
    if(!payload.subject||!payload.message)return;
    run(async()=>{
      const info=await call({action:"recipients",audience:payload.audience});
      if(!info.count){message.textContent="No eligible recipients for this audience.";message.scrollIntoView();return;}
      ask("Queue "+info.count+" individual emails?",audience+" · "+Math.ceil(info.count/150)+" day(s) minimum at full capacity\n\nHackwarts · "+payload.subject+"\n\n"+payload.message+"\n\nOpen the Common Room →\nHackwarts · HackSphere · IPEC, Ghaziabad",
        {action:"announce",...payload,stamp:info.stamp,id:crypto.randomUUID()});
    });
  };
  $("#resume").onclick=()=>ask("Enable registration?",
    "Student email sign-in will be available. Registration and team changes will follow the published opening and closing times. Pausing later will keep sign-in available.",
    {action:"resume"});
  const panels={"#access":admins,"#activity":audit,"#email-panel":campaigns};
  for(const [id,refresh] of Object.entries(panels))$(id).ontoggle=()=>{if($(id).open)run(refresh);};
  for(const link of document.querySelectorAll(".tools-nav a"))link.onclick=e=>{
    e.preventDefault();
    const box=$(link.hash);if(box.tagName==="DETAILS")box.open=true;box.scrollIntoView();
  };
  function ask(question,preview,command){
    $("#question").textContent=question;
    $("#preview").textContent=preview;
    const form=$("#confirm form");
    form.reset();
    const reasonField=form.elements.reason;
    reasonField.setCustomValidity("");
    reasonField.oninput=()=>reasonField.setCustomValidity("");
    const download=command.action==="workbook"||command.action==="export";
    form.querySelector("button:last-of-type").textContent=download?"Download":"Confirm";
    form.elements.reason.placeholder=download?"e.g. Prepare the check-in list":"";
    form.onsubmit=e=>{
      e.preventDefault();
      const reason=values(form).reason.trim();
      if(reason.length<5){
        reasonField.setCustomValidity("Enter a reason of at least five characters, excluding surrounding spaces.");
        reasonField.reportValidity();
        return;
      }
      dialog.close();
      run(async()=>{
        if(download)message.textContent="Preparing download…";
        const result=await call({...command,reason});
        if(command.action==="export"||command.action==="workbook"){
          const a=document.createElement("a");
          a.href=URL.createObjectURL(result);a.download=command.action==="workbook"?"Hackwarts-"+(command.mode==="all"?"registrations":command.mode)+".xlsx":"hackwarts-page-"+(filter.page+1)+".csv";a.click();
          setTimeout(()=>URL.revokeObjectURL(a.href),10000);
          message.textContent=command.action==="workbook"?"Excel file prepared. Check your downloads for "+a.download+".":"Page summary prepared.";
        }else{
          if(command.action==="publish")$("#notice").reset();
          if(command.action==="announce")$("#announce").reset();
          if(command.action==="grant_admin")$("#add-admin").reset();
          if(command.action==="bulk"){$("#sheet").value="";previewBox.replaceChildren();}
          await load(command.action==="announce"?"Announcement queued. Monitor delivery in Recent sends.":"Changes saved.");
          for(const [id,refresh] of Object.entries(panels))if($(id).open)await refresh();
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
  const downloads={
    teams:["Download teams?","Each team has one number. The team lead appears first, followed by the other team members. Edit Selection status once per team to shortlist."],
    students:["Download all students?","One row per registered student. This file is for sorting and filtering individual records."],
    all:["Download the complete workbook?","Includes the grouped Teams sheet, the student list and a leaders-only contact list."]
  };
  for(const button of document.querySelectorAll(".downloads button")){
    const mode=button.dataset.mode,[label,description]=downloads[mode];
    button.onclick=()=>ask(label,description+"\n\nIncludes private contact and college details. This download is logged.",{action:"workbook",mode});
  }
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
