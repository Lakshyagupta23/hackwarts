const letters = {
  announcement: ["Announcement", "", "Open the Common Room"],
  receipt: ["Registration received", "We’ve received your team’s entry. Keep the reference below for your records. Selection and campus admission are separate steps.", "View your entry"],
  invitation: ["You’re invited to a team", "A Hackwarts team leader invited this address. Sign in with this email to review the team and accept or decline. If the invitation was unexpected, you can ignore it.", "Review invitation"],
  membership: ["You’ve joined a team", "Your place on the team is confirmed. You can review the roster and your profile in the Common Room. Team membership alone does not grant admission.", "View your team"],
  submission: ["A reminder from the workshop", "Check the submission deadline in the Common Room. Submit your project before the deadline and keep your submission receipt.", "Review submission"],
  decision: ["Your application has an update", "A decision is ready. Sign in to read it privately and check whether any action is needed.", "Read decision"],
  pass: ["Your entry pass is ready", "Open your personal pass before you arrive on campus. Keep it private and bring your student ID.", "Open pass"],
  reminder: ["Plan your journey to Hackwarts", "Check the latest arrival time, venue and event instructions before you set out.", "Check event details"],
  certificate: ["Your certificate is ready", "Review your name and download your certificate from the Common Room.", "View certificate"],
  test: ["Test receipt", "This is a test of Hackwarts email delivery. No registration, invitation or admission has been created.", "Visit Hackwarts"]
} as const;

export type Kind = keyof typeof letters;
export type Job = {
  id: string;
  kind: Kind;
  recipient: string | null;
  announcement?: {subject:string;body:string} | null;
  reference: string | null;
  invite: string | null;
};
const origin = "https://hackwarts-cyan.vercel.app";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const mailbox = /^[a-z0-9_+.'%-]+@[a-z0-9.-]+\.[a-z]{2,63}$/i;

export function letter(job: Job, sender: string) {
  const to = job.kind === "test" ? sender : job.recipient;
  if (!to || to.length > 254 || !mailbox.test(to) || !uuid.test(job.id) ||
    !mailbox.test(sender) || !sender.endsWith("@gmail.com")) throw Error("invalid_mailbox");
  let url = origin + "/dashboard.html";
  let detail = "";
  if (job.kind === "invitation") {
    if (!job.invite || !uuid.test(job.invite)) throw Error("invalid_invitation");
    url += "#invite=" + job.invite;
  } else if (job.kind === "receipt") {
    if (!job.reference || !/^HW-[A-F0-9]{32}$/.test(job.reference)) throw Error("invalid_reference");
    detail = "Reference " + job.reference;
  } else if (job.kind === "reminder") url = origin + "/event.html";
  else if (job.kind === "test") url = origin + "/";
  const [fixedTitle,fixedBody,action] = letters[job.kind];
  const copy=job.kind==="announcement"?job.announcement:null;
  if(job.kind==="announcement"&&(!copy?.subject.trim()||!copy.body.trim()||copy.subject.length>120||
      copy.body.length>3000||/[\r\n\0]/.test(copy.subject)))throw Error("invalid_announcement");
  const title=copy?.subject??fixedTitle,body=copy?.body??fixedBody;
  const escape=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const footer = "Hackwarts · HackSphere · IPEC, Ghaziabad";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title></head>
    <body style="margin:0;padding:24px 12px;background:#0d2620">
    <main style="max-width:520px;margin:auto;background:#fff2d8;color:#322516;padding:28px;border:2px solid #c49b52;font:17px/1.55 Georgia,serif">
    <p style="letter-spacing:2px;font: bold 13px Arial;color:#69400d">HACKWARTS &nbsp; ✦ &nbsp; OWL POST</p>
    <h1 style="font-size:28px;line-height:1.2;color:#12352c">${escape(title)}</h1>
    <p style="white-space:pre-line">${escape(body)}</p>${detail ? '<p style="overflow-wrap:anywhere;font:bold 14px monospace">' + detail + '</p>' : ''}
    <p style="margin:28px 0"><a style="display:inline-block;background:#641c30;padding:13px 20px;color:#fff8e5;font:bold 16px Georgia" href="${url}">${action}</a></p>
    <p style="font:14px/1.5 Arial;color:#594631;border-top:1px solid #be995a;padding-top:18px">${footer}</p>
    </main></body></html>`;
  return {
    from: {name:"Hackwarts",address:sender}, to: {address:to,name:""},
    messageId: "<" + job.id + "@gmail.com>", subject: "Hackwarts · " + title,
    text: [title,body,detail,action + "\n" + url,footer].filter(Boolean).join("\n\n"), html,
  };
}

export function smtpOutcome(error: unknown) {
  const {responseCode,command,code} = (error || {}) as { responseCode?: number;command?: string;code?: string };
  if (responseCode && responseCode >= 400 && responseCode < 500) return "retry";
  if (code === "EAUTH" || command?.startsWith("AUTH")) return "failed";
  if (responseCode && responseCode >= 500)
    return command === "RCPT TO" && [550,551,553].includes(responseCode) ? "bounced" : "failed";
  if (["CONN","EHLO","HELO","MAIL FROM","RCPT TO"].includes(command || "")) return "retry";
  return "uncertain";
}

export async function deliver(job: Job,sender: string,send: (mail: ReturnType<typeof letter>)=>Promise<unknown>) {
  let message;
  try { message = letter(job,sender); } catch { return "failed"; }
  try { await send(message); return "sent"; }
  catch (error) { return smtpOutcome(error); }
}
