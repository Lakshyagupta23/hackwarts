// This module is mounted only for the authenticated Common Room.
window.HWTeam = function (scope, openTeam) {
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
  const link = new URLSearchParams(location.hash.slice(1)).get("invite");
  let requested = link;
  const errors = {
    already_joined: "You already belong to a team. Leave it before accepting another invitation.",
    stale: "This invitation has expired or changed. Ask the leader for a fresh invitation.",
    unavailable: "This action is unavailable for your account. Refresh your team to check.",
    duplicate: "That person already has a place or an invitation on this team.",
    full: "The team size must cover joined members and active invitations. Cancel unused invitations or increase the size.",
    locked: "Roster changes are closed. Contact the organizers if you need help.",
    sign_in_required: "Sign in through Owl Post, then reopen Team.",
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
      field(form,"Team size","size",String(values.capacity),["3","4","5"]);
      field(form,"Track","track",values.track,HW_CONFIG.TRACKS.map(t=>t.name));
    } else {
      field(form,"Full name","name",values.name);
      if (action === "invite" || action === "replace") {
        field(form,"Email address","email");
      } else {
        const tel=field(form,"Phone number","phone",values.phone||"");
        tel.type="tel";tel.autocomplete="tel";tel.maxLength=25;tel.placeholder="+91 98765 43210";
        tel.oninput=()=>tel.setCustomValidity(/^\+?(?!0+$)[0-9]{8,15}$/.test(tel.value.trim().replace(/[ ()-]/g,""))?"":"Enter 8–15 digits with an optional leading +.");
        field(form,"College","college",values.college);
        field(form,"Course","course",values.course);
        field(form,"Year","year",values.year,["1st Year","2nd Year","3rd Year","4th Year","Postgraduate"]);
        if (action === "accept") {
          const check = field(form,"I agree to the rules and the use of my contact details for event coordination.","consent","on");
          check.type = "checkbox";
        }
      }
    }
    const submit = element(form,"button",({accept:"Join team",replace:"Replace and invite",invite:"Create invitation"})[action] || "Save changes","trim");
    submit.type = "submit";
    form.onsubmit = e => {
      e.preventDefault();
      if (action === "replace" && !confirm("Remove this member and invite the replacement?")) return;
      send({action,id,...Object.fromEntries(new FormData(form))});
    };
  }
  const date = value => new Date(value).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}) + " IST";
  function render(view) {
    const {team,invitations,profile} = view;
    content.replaceChildren();
    document.querySelector("#roll-size").textContent = team ? team.members.length + "/" + team.capacity : "";
    if (requested && !invitations.some(i=>i.id===requested))
      element(content,"p","This link is no longer active for your signed-in email.");
    if (team) {
      element(content,"h3",team.name);
      element(content,"p",team.track+" · "+(team.complete?"Roster complete":"Awaiting members")+" · "+team.status.replaceAll("_"," "));
      element(content,"p",team.editable ? "Changes close "+date(view.deadline) : "Roster locked. Contact the organizers for corrections.");
      element(content,"h4","Confirmed members");
      for (const member of team.members) {
        const row = element(content,"div",undefined,"team-line");
        element(row,"strong",member.name + (member.self ? " (you)" : "") + (member.leader ? " · Leader" : ""));
        if (team.leader && !member.leader && !member.self && team.editable) {
          editor(row,"Replace member","replace",member.id);
          confirmAction(row,"Remove","Remove "+member.name+" from the team?",{action:"remove",id:member.id});
        }
      }
      if (team.leader) {
        element(content,"h4","Invitations");
        if (!team.pending.length) element(content,"p","No pending invitations.");
        if (team.editable) element(content,"p","Share each invitation privately. Only the invited email can accept. Teammates add their own phone and college details when joining.");
        for (const item of team.pending) {
          const row = element(content,"div",undefined,"team-line");
          element(row,"strong",item.name+" · "+item.email);
          element(row,"span",item.expired ? "Expired" : "Pending until "+date(item.expires));
          if (!team.editable) continue;
          const id = item.id;
          if (!item.expired) button(row,"Copy link",async()=>{
            const url = new URL("/dashboard.html",location.origin);
            url.hash = "invite="+id;
            try { await navigator.clipboard.writeText(url.href); status.textContent = "Link copied."; }
            catch { const box = element(row,"input"); box.readOnly=true; box.value=url.href; box.setAttribute("aria-label","Invitation link"); box.select(); }
          });
          confirmAction(row,"Renew link","Invalidate the old link and issue a new one?",{action:"renew",id});
          confirmAction(row,"Cancel invitation","Cancel this invitation?",{action:"cancel",id});
        }
        if (team.editable) {
          if (team.members.length + team.pending.filter(i=>!i.expired).length < team.capacity)
            editor(content,"Invite a teammate","invite");
          editor(content,"Edit team and track","edit",undefined,team);
        }
      }
      if (profile) {
        element(content,"h4","My profile");
        element(content,"p",[profile.name,profile.college,profile.course,profile.year].join(" · "));
        if(profile.email)element(content,"p",[profile.email,profile.phone].filter(Boolean).join(" · "));
        if (team.editable) editor(content,"Edit my profile","profile",undefined,profile);
      }
      if (team.editable && !team.leader)
        confirmAction(content,"Leave team","Leave "+team.name+"? You will need a new invitation to rejoin.",{action:"leave"});
    } else if (!invitations.length) {
      element(content,"p","No team or invitations yet. Ask your leader to invite your verified email.");
      element(content,"a","Register a team →","ink-link").href="register.html";
    }
    const inbox = invitations.length && element(content,"h4","Your invitations");
    for (const item of invitations) {
      const row=element(content,"div",undefined,"team-line");
      element(row,"strong",item.team+" · "+item.track);
      element(row,"span","Expires "+date(item.expires));
      if (item.editable) {
        if (!team) editor(row,"Accept invitation","accept",item.id,profile || {});
        else element(row,"p","You already belong to a team.");
        confirmAction(row,"Decline","Decline this invitation?",{action:"decline",id:item.id});
      } else element(row,"p","Invitations are paused.");
      if (requested === item.id) inbox.after(row);
    }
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
      if (command && requested===command.id) {
        requested=null;
        history.replaceState(history.state,"",location.pathname+location.search);
      }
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
    if (requested) openTeam();
    else if (desk.open && !panel.hidden) send();
  };
  if (scope.accountReady) queueMicrotask(scope.onAccountReady);
  return () => {
    content.replaceChildren();
    if (!scope.accountReady) {
      status.textContent = "Sign in through Owl Post to view your team.";
      button(content,"Go to sign-in",()=>{ desk.close(); document.querySelector("[data-account] input").focus(); });
    } else if (!busy) send();
  };
};
