import {PGlite} from "@electric-sql/pglite";
import {readFileSync,readdirSync} from "node:fs";
import {test,expect,vi} from "vitest";
import {deliver,letter,smtpOutcome,type Job,type Kind} from "../supabase/functions/owl-post/mail";

const sender="hackwarts.example@gmail.com";
const id=()=>crypto.randomUUID();
const reference="HW-"+"A".repeat(32);
const job:Job={id:id(),recipient:"student@example.test",kind:"invitation",invite:id(),reference};
test("each email has one recipient, a fixed destination and a plain-text alternative",async()=>{
  for (const kind of ["test","receipt","invitation","membership","pass","submission","certificate","decision","reminder"] as Kind[]){
    const m=letter({...job,kind},sender);
    expect(m.to.address).toBe(kind==="test"?sender:job.recipient);
    for (const part of [m.text,m.html]){
      expect(part).toContain("https://hackwarts-cyan.vercel.app/");
      expect(part.includes(reference)).toBe(kind==="receipt");
      expect(part.includes("#invite="+job.invite)).toBe(kind==="invitation");
    }
  }
  const news=letter({...job,kind:"announcement",announcement:{subject:"Finals & <teams>",body:"A <script>hello</script>"}},sender);
  expect(news.html).toContain("&lt;script&gt;");
  expect(news.text).toContain("A <script>");
  expect(news.to.address).toBe(job.recipient);
  expect(()=>letter({...job,kind:"announcement",announcement:{subject:"bad\\n".replace("\\n","\n")+"Bcc: x",body:"hello"}},sender)).toThrow();
  const smtp=vi.fn().mockResolvedValue({});
  expect(await deliver({...job,recipient:"a@b.com,other@b.com"},sender,smtp)).toBe("failed");
  expect(await deliver({...job,invite:'"><script>'},sender,smtp)).toBe("failed");
  expect(smtp).not.toHaveBeenCalled();
  expect(await deliver(job,sender,smtp)).toBe("sent");
  smtp.mockRejectedValueOnce({responseCode:421});
  expect(await deliver(job,sender,smtp)).toBe("retry");
  expect(smtpOutcome({command:"RCPT TO",responseCode:550})).toBe("bounced");
  expect(smtpOutcome({command:"DATA",code:"ETIMEDOUT"})).toBe("uncertain");
  expect(smtpOutcome({code:"EAUTH"})).toBe("failed");
});

test("mail is transactional, private, single-claim and resilient to SMTP outages",async()=>{
  const db=new PGlite();
  const leader=id(), member=id();
  const run=(sql:string)=>db.exec(sql);
  async function value<T=unknown>(expression:string,params:unknown[]=[]){
    return (await db.query<{v:T}>("select "+expression+" as v",params)).rows[0]!.v;
  }
  const ticket=()=>value<string>("hw_private.mail_ticket()");
  const claim=(key:string)=>value<Job[]>("public.mail_claim($1)",[key]);
  const finish=(key:string,state:string)=>value("public.mail_finish($1,$2)",[key,state]);
  const staff=(action:string,id?:string)=>value<{id:string;retryable:boolean}[]>("public.mail_support($1)",[JSON.stringify({action,id})]);
  const data={name:"Example",email:"a@example.test",college:"College",phone:"+919000000001",year:"1st Year",course:"CS",
    team:"Team",consent:"on",track:"Create",clientToken:id(),
    members:[{name:"B",email:"b@example.test"},{name:"C",email:"c@example.test"}]};
  const register=()=>value("public.register_team($1)",[JSON.stringify(data)]);
  try {
    await run(readFileSync("tests/pg-fixture.sql","utf8"));
    for(const f of readdirSync("supabase/migrations").sort()) await run(readFileSync("supabase/migrations/"+f,"utf8"));
    await run(readFileSync("tests/pg-open.sql","utf8"));
    await run(`insert into auth.users values ('${leader}','a@example.test',now()),('${member}','b@example.test',now());
      set app.uid='${leader}'; set role authenticated;`);
    await run("begin");
    await register();
    await run("rollback; reset role");
    expect(await value("(select count(*)::int from hw_private.email_jobs)")).toBe(0);
    await run("set role authenticated");
    await register(); await register();
    await expect(run("select * from hw_private.email_jobs")).rejects.toThrow();
    await expect(claim(id())).rejects.toThrow();
    await expect(staff("list")).rejects.toThrow(/forbidden/);
    await run("reset role");
    expect(await value("(select count(*)::int from hw_private.email_jobs)")).toBe(3);
    expect(await ticket()).toBeNull();
    await run("update hw_private.mail_control set enabled=true");
    const key=await ticket();
    await run("set role service_role");
    await expect(claim(id())).rejects.toThrow(/invalid_ticket/);
    const batch=await claim(key);
    expect(batch).toHaveLength(3);
    await expect(claim(key)).rejects.toThrow(/invalid_ticket/);
    const receipt=batch.find(j=>j.kind==="receipt")!;
    const b=batch.find(j=>j.recipient==="b@example.test")!;
    const c=batch.find(j=>j.recipient==="c@example.test")!;
    expect(receipt.recipient).toBe(data.email);
    await finish(receipt.id,"retry"); await finish(b.id,"sent"); await finish(c.id,"retry");
    await run("reset role");
    expect(await ticket()).toBeNull();
    expect(await value("(select reference from registrations)")).toBe(receipt.reference);
    await run("set role authenticated");
    await value("public.team_portal($1)",[JSON.stringify({action:"cancel",id:c.invite})]);
    await run(`set app.uid='${member}'`);
    await value("public.team_portal($1)",[JSON.stringify({action:"accept",id:b.invite,...data})]);
    await run("reset role; update hw_private.email_jobs set due_at=now()");
    const retry=await claim(await ticket());
    expect(retry.map(j=>j.kind).sort()).toEqual(["membership","receipt"]);
    expect(retry.find(j=>j.kind==="receipt")?.id).toBe(receipt.id);
    expect(retry.find(j=>j.kind==="membership")?.recipient).toBe("b@example.test");
    await finish(receipt.id,"failed");
    await run(`update hw_private.email_jobs set started_at=now()-interval '6 minutes' where state='sending';
      insert into event_roles select id,'${leader}','super_admin' from events`);
    expect(await ticket()).toBeNull();
    await run(`set role authenticated; set app.uid='${leader}'; set app.jwt='{"aal":"aal1"}'`);
    await expect(staff("list")).rejects.toThrow(/forbidden/);
    await run(`set app.jwt='{"aal":"aal2"}'`);
    const list=await staff("list");
    expect(list).toHaveLength(2);
    expect(JSON.stringify(list)).not.toContain("@");
    expect(list.filter(j=>j.retryable).map(j=>j.id)).toEqual([receipt.id]);
    await expect(staff("retry",b.id)).rejects.toThrow(/unavailable/);
    await staff("bounce",b.id);
    await expect(staff("retry",b.id)).rejects.toThrow(/unavailable/);
    await staff("retry",receipt.id);
    await expect(staff("retry",receipt.id)).rejects.toThrow(/unavailable/);
    await run("reset role");
    const last=await claim(await ticket());
    expect(last.map(j=>j.id)).toEqual([receipt.id]);
    await finish(receipt.id,"sent");
    expect(await ticket()).toBeNull();
  } finally { await db.close(); }
},60000);
