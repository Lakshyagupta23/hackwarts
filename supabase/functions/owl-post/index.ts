import nodemailer from "npm:nodemailer@10.6.7";
import { deliver, type Job } from "./mail.ts";

const env = (name: string) => Deno.env.get(name) || "";
const response = (status: number) => new Response(null,{status,headers:{"Cache-Control":"no-store"}});

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return response(405);
  const ticket = request.headers.get("x-owl-ticket");
  if (!ticket || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(ticket)) return response(403);
  try {
    const sender = env("HACKWARTS_GMAIL_USER").trim().toLowerCase();
    const pass = env("HACKWARTS_GMAIL_PASSWORD").replace(/\s/g,"");
    const secret = JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}").default;
    const key = secret || env("SUPABASE_SERVICE_ROLE_KEY");
    if (!key || !/^[a-z0-9.]+@gmail\.com$/.test(sender) || pass.length !== 16) return response(503);
    const rpc = async (name:string, data:object) => {
      const headers = new Headers({"content-type":"application/json",apikey:key});
      if (!secret) headers.set("Authorization","Bearer " + key);
      return fetch(env("SUPABASE_URL") + "/rest/v1/rpc/" + name,{
        method:"POST",headers,body:JSON.stringify(data),redirect:"error",signal:AbortSignal.timeout(6000),
      });
    };
    // A single-use database ticket authenticates the scheduled call. Never
    // accept a recipient, URL or message body from the HTTP client.
    const claim = await rpc("mail_claim",{ticket});
    if (!claim.ok) return response(claim.status === 403 ? 403 : 503);
    const jobs: Job[] = await claim.json();
    const smtp = nodemailer.createTransport({
      host:"smtp.gmail.com",port:465,secure:true,auth:{user:sender,pass},
      disableFileAccess:true,disableUrlAccess:true,connectionTimeout:9000,greetingTimeout:9000,socketTimeout:18000,
    });
    const results = await Promise.allSettled(jobs.map(async job=>{
      const outcome = await deliver(job,sender,mail=>smtp.sendMail(mail));
      const saved = await rpc("mail_finish",{job_id:job.id,outcome});
      if (!saved.ok) throw Error("status_unavailable");
    }));
    smtp.close();
    return response(results.every(r=>r.status==="fulfilled") ? 204 : 503);
  } catch { return response(503); }
});
