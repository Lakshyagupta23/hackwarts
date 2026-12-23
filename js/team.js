// This module is mounted only for the authenticated Common Room.
window.HWTeam = function (scope) {
  "use strict";
  const panel = document.querySelector("#team");
  const sheet = panel.closest(".sheet-content");
  const desk = panel.closest("dialog");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.tabIndex = -1;
  const content = document.createElement("div");
  content.className = "team-book";
  panel.querySelector(".room-heading").after(status, content);
  let busy = false;
  const errors = {
    stale: "This roster has changed. Refresh the team and try again.",
    unavailable: "This action is unavailable for your account. Refresh your team to check.",
    duplicate: "An email already appears on a roster. Check the address or contact the organizers.",
    full: "Keep 3–5 students on the team, including yourself.",
    locked: "Roster changes are closed. Contact the organizers if you need help.",
    sign_in_required: "Sign in with your leader email, then reopen Team.",
    invalid_input: "Check your details and try again.",
    rate_limited: "Please wait a minute before trying again."
  };
  function element(parent, tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    parent.append(node);
    return node;
  }
  function button(parent, label, fn) {
    const node = element(parent,"button",label,"trim");
    node.type = "button";
    node.onclick = fn;
    return node;
  }
  function confirmAction(parent, label, question, command) {
    button(parent,label,()=>{ if (confirm(question)) send(command); });
  }
  function details(parent,title) {
    const box = element(parent,"details");
    element(box,"summary",title);
    return box;
  }
  function field(form,label,key,value="",options) {
    const wrapper = element(form,"label",label);
    const input = element(wrapper,options ? "select" : "input");
    input.name = key;
    input.required = true;
    if (options) {
      input.add(new Option("Select…",""));
      for (const option of options) input.add(new Option(option,option));
    } else {
      input.maxLength = key === "email" ? 254 : 180;
      if (key === "email") input.type = "email";
    }
    input.value = value;
    return input;
  }
  function editor(parent,title,action,id,values={}) {
    const form = element(details(parent,title),"form");
    if (action === "edit") {
      field(form,"Team name","team",values.name);
      field(form,"Track","track",values.track,HW_CONFIG.TRACKS.map(t=>t.name));
    } else {
      field(form,"Full name","name",values.name);
      if (action !== "profile") field(form,"Email address","email",values.email);
      const tel=field(form,"Phone number","phone",values.phone||"");
      tel.type="tel";tel.maxLength=25;tel.placeholder="+91 98765 43210";
      tel.oninput=()=>tel.setCustomValidity(/^\+?(?!0+$)[0-9]{8,15}$/.test(tel.value.trim().replace(/[ ()-]/g,""))?"":"Enter 8–15 digits with an optional leading +.");
      field(form,"College","college",values.college);
      field(form,"Course","course",values.course);
      field(form,"Year","year",values.year,["1st Year","2nd Year","3rd Year","4th Year","Postgraduate"]);
      if (action !== "profile") {
        form.autocomplete="off";
        field(form,"I have this teammate’s permission to share their details.","consent","on").type="checkbox";
      }
    }
    const submit = element(form,"button",action==="add_member"?"Add to roster":"Save changes","trim");
    submit.type = "submit";
    form.onsubmit = e => {
      e.preventDefault();
      send({action,id,...Object.fromEntries(new FormData(form))});
    };
  }
  const date = value => new Date(value).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}) + " IST";
  function render(view) {
    const {team} = view;
    content.replaceChildren();
    document.querySelector("#roll-size").textContent = team ? team.members.length + " students" : "";
    if (team) {
      element(content,"h3",team.name);
      element(content,"p",team.track+" · Roster complete · "+team.status.replaceAll("_"," "));
      element(content,"p",team.editable ? "Changes close "+date(view.deadline) : "Roster locked. Contact the organizers for corrections.");
      element(content,"p","Only you receive registration emails. Share updates with your teammates.");
      if (team.editable) editor(content,"Edit team","edit",undefined,team);
      for (const member of team.members) {
        const row = element(content,"div",undefined,"team-line");
        element(row,"strong",member.name + (member.leader ? " · Team lead (you)" : " · Team member"));
        element(row,"span",member.email+" · "+member.phone);
        element(row,"span",[member.college,member.course,member.year].join(" · "));
        if (!team.editable) continue;
        if (member.leader) editor(row,"Edit my profile","profile",undefined,member);
        else {
          editor(row,"Edit member","update_member",member.id,member);
          if (team.capacity>3) confirmAction(row,"Remove","Remove "+member.name+" from the team?",{action:"remove_member",id:member.id});
        }
      }
      if (team.editable && team.capacity<5) editor(content,"Add member","add_member");
    } else element(content,"p","No team registered under this address. Only the team leader can access the roster.");
    button(content,"Refresh team",()=>send());
  }
  async function send(command) {
    if (busy || scope.signal.aborted) return;
    busy = true;
    content.inert = true;
    content.setAttribute("aria-busy","true");
    status.textContent = command ? "Saving…" : "Checking your team…";
    try {
      const res = await fetch("/api/team",{signal:scope.signal,cache:"no-store",
        method:command ? "POST" : "GET",headers:command ? {"Content-Type":"application/json"} : {},
        body:command && JSON.stringify(command)});
      const data = await res.json();
      if (!res.ok) {
        if (res.status===401 || res.status===403) content.replaceChildren();
        throw new Error(errors[data.error] || "Team unavailable. Refresh before retrying.");
      }
      if (scope.signal.aborted) return;
      render(data);
      status.textContent = command ? "Team updated." : "";
    } catch (err) {
      if (scope.signal.aborted) return;
      status.textContent = Object.values(errors).includes(err.message) ? err.message : "Team unavailable. Refresh before retrying.";
      if (!content.children.length) button(content,"Retry",()=>send());
    } finally {
      content.inert=false;
      content.removeAttribute("aria-busy");
      busy=false;
      if (desk.open && !panel.hidden) {
        sheet.scrollTop=0;
        if (command) status.focus({preventScroll:true});
      }
    }
  }
  scope.onAccountReady=()=>{
    if (scope.signal.aborted) return;
    if (desk.open && !panel.hidden) send();
  };
  if (scope.accountReady) queueMicrotask(scope.onAccountReady);
  return () => {
    content.replaceChildren();
    if (!scope.accountReady) {
      status.textContent = "Sign in with your leader email to view your team.";
      button(content,"Go to sign-in",()=>{ desk.close(); document.querySelector("[data-account] input").focus(); });
    } else if (!busy) send();
  };
};
