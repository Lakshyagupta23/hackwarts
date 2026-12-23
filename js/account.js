// Session cookies stay HttpOnly. Email login is a separate server capability.
window.HWAccount = function (scope) {
  const root = document.querySelector("[data-account]");
  if (!root || !HW_CONFIG.AUTH_ENABLED) return;
  root.hidden = false;
  root.innerHTML = `
    <div class="account-heading"><span aria-hidden="true">✦</span><h2>${document.body.dataset.page==="room"?"Team leader sign-in":"Owl Post"}</h2></div>
    <div class="account-body">
      <form>
        <label>Email address<input name="email" type="email" maxlength="254" autocomplete="email" required></label>
        <label hidden>Email code<input name="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6,10}" maxlength="10" required disabled></label>
        <button type="submit">Send sign-in code</button>
        <button type="button" data-resend hidden>Resend</button>
        <button type="button" data-change hidden>Change email</button>
      </form>
      <button type="button" data-out hidden>Sign out</button>
      <p role="status" aria-live="polite">Checking your session…</p>
      <p class="account-receipt"></p>
    </div>`;
  const form = root.querySelector("form"), email = form.elements.email, code = form.elements.code;
  const submit = form.querySelector("[type=submit]"), out = root.querySelector("[data-out]");
  const change = root.querySelector("[data-change]"), resend = root.querySelector("[data-resend]");
  const note = root.querySelector("[role=status]"), receipt = root.querySelector(".account-receipt");
  if(HW_CONFIG.HOSTED)form.hidden=true;
  let timer, busy = false, until = 0;
  const signal = scope.signal;
  scope.disposeWith(() => clearInterval(timer));
  async function api(body, route = "/api/auth") {
    const res = await fetch(route, {method:body ? "POST" : "GET", signal, cache:"no-store",
      headers:body ? {"Content-Type":"application/json"} : {}, body:body && JSON.stringify(body)});
    if (!res.ok) throw res.status;
    return res.json();
  }
  function tick() {
    const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    resend.disabled = busy || seconds > 0;
    resend.textContent = seconds ? "Resend in " + seconds + "s" : "Resend code";
    if (!seconds) clearInterval(timer);
  }
  function reset() {
    root.classList.remove("account-active");
    clearInterval(timer);
    form.hidden = false;
    form.reset();
    email.readOnly = false;
    code.disabled = code.parentElement.hidden = change.hidden = resend.hidden = out.hidden = true;
    receipt.textContent = "";
    submit.textContent = "Send sign-in code";
    note.textContent = "Verify your email to access your entry on this device.";
  }
  async function signedIn(user) {
    root.classList.add("account-active");
    clearInterval(timer);
    form.hidden = true;
    code.value = "";
    out.hidden = false;
    note.textContent = "Signed in as " + user.email;
    scope.accountReady = true;
    window.dispatchEvent(new Event("hw-session-ready"));
    scope.onAccountReady?.();
    if (HW_CONFIG.API_URL) {
      try {
        const saved = await api(null,"/api/receipt");
        receipt.textContent = "Entry " + saved.reference + " · " + saved.status.replaceAll("_"," ");
      } catch (status) {
        receipt.textContent = status === 404 ? "" : "Receipt unavailable. Refresh to retry.";
      }
      const leader = document.querySelector("#r-email");
      if (leader) {
        leader.value = leader.defaultValue = user.email;
        leader.readOnly = true;
      }
    }
  }
  async function run(fn) {
    if (busy) return;
    busy = true;
    change.disabled = submit.disabled = resend.disabled = out.disabled = true;
    try { await fn(); }
    catch (status) {
      if (!signal.aborted) note.textContent = status === 429 ? "Too many attempts. Please wait before trying again."
        : status === 401 ? "This code is invalid or expired. Request another code."
        : "Sign-in is unavailable. Try again shortly.";
    } finally {
      busy = false;
      change.disabled = submit.disabled = out.disabled = false;
      tick();
    }
  }
  async function send() {
    const address = email.value.trim();
    email.readOnly = true;
    try { await api({action:"send",email:address}); }
    catch (e) { email.readOnly = !code.disabled; throw e; }
    code.disabled = code.parentElement.hidden = change.hidden = resend.hidden = false;
    submit.textContent = "Verify code";
    code.value = "";
    code.focus();
    note.textContent = "Enter the code sent to " + address + ".";
    until = Date.now() + 60000;
    clearInterval(timer);
    timer = setInterval(tick,1000);
  }
  scope.listen(form,"submit",e=>{
    e.preventDefault();
    run(code.disabled ? send : async()=>signedIn(await api({action:"verify",email:email.value,code:code.value})));
  });
  scope.listen(change,"click",()=>{ reset(); email.focus(); });
  scope.listen(resend,"click",()=>run(send));
  scope.listen(out,"click",()=>run(async()=>{
    const result = await api({action:"logout"});
    if (HW_CONFIG.API_URL) {
      try { for (const key of ["hw_live_receipt","hw_live_registration_v1","hw_live_anim"]) sessionStorage.removeItem(key); } catch {}
      location.reload();
      return;
    }
    reset();
    note.textContent = result.revoked ? "Signed out." : "Signed out here. Server revocation was unavailable.";
  }));
  run(async()=>{
    let user;
    try { user = await api(); }
    catch (status) {
      if (status !== 401) throw status;
      try { user = await api({action:"refresh"}); }
      catch (status) {
        if(status!==401)throw status;
        if(HW_CONFIG.HOSTED){
          await HW_CONFIG.eventReady;
          if(signal.aborted)return;
          if(!HW_CONFIG.emailSignIn){
            note.textContent="Email sign-in is currently unavailable. No code has been sent.";
            return;
          }
        }
        return reset();
      }
    }
    await signedIn(user);
  });
};
