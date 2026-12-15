import {z} from "zod";
import {endpoint,Failure,input,json,provider} from "../server/http";
import {identity} from "../server/session";
import {rosterFile} from "../server/roster";

const id=z.uuid();
const reason=z.string().trim().min(5).max(220);
const pagination={page:z.int().min(0).max(10000),query:z.string().trim().max(90),status:z.string().max(24)};
const review=z.enum(["submitted","under_review","waitlisted","shortlisted","not_selected"]);
const date=z.iso.datetime({offset:true});
const decisionRow=z.strictObject({ref:z.string().regex(/^HW-[A-F0-9]{32}$/),previous:z.string().max(24),status:z.string().max(24)});
const rows=z.array(decisionRow).min(1).max(3000);
const audience=z.enum(["members","leaders","shortlisted","waitlisted"]);
const profile=z.strictObject({name:z.string().max(180),phone:z.string().max(25).nullable(),college:z.string().max(180),course:z.string().max(180),year:z.string().max(35)});
const extra=[
  z.strictObject({action:z.enum(["admins","campaigns"])}),
  z.strictObject({action:z.literal("history"),cursor:z.string().regex(/^\d+$/).optional()}),
  z.strictObject({action:z.literal("grant_admin"),email:z.email().max(254),reason}),
  z.strictObject({action:z.enum(["revoke_admin","revoke_invite","stop_mail"]),id,reason}),
  z.strictObject({action:z.literal("resume"),reason}),
  z.strictObject({action:z.enum(["cancel_entry","restore_entry"]),id,previous:z.string().max(24),reason}),
  z.strictObject({action:z.literal("correct"),id,email:z.string().max(254),profile,previous:profile,reason}),
  z.strictObject({action:z.literal("preview"),rows}),
  z.strictObject({action:z.literal("bulk"),rows,reason}),
  z.strictObject({action:z.literal("recipients"),audience}),
  z.strictObject({action:z.literal("announce"),audience,id,stamp:z.string().length(32),subject:z.string().trim().min(1).max(120),message:z.string().trim().min(1).max(3000),reason})
] as const;
const commands=z.discriminatedUnion("action",[
  ...extra,
  z.strictObject({action:z.literal("list"),...pagination}),
  z.strictObject({action:z.literal("directory"),...pagination}),
  z.strictObject({action:z.literal("workbook"),mode:z.enum(["teams","students","all"]).optional(),reason}),
  z.strictObject({action:z.literal("decision"),id,reason,previous:z.string().max(24),
    status:z.enum(["submitted","waitlisted","shortlisted","not_selected","confirmed"])}),
  z.strictObject({action:z.literal("export"),reason,...pagination}),
  z.strictObject({action:z.literal("review"),id,status:review,previous:review,reason}),
  z.strictObject({action:z.literal("pause"),reason}),
  z.strictObject({action:z.literal("schedule"),open:date,close:date,start:date,end:date,reason}),
  z.strictObject({action:z.literal("publish"),message:z.string().trim().min(1).max(800),
    audience:z.enum(["members","leaders","shortlisted"]),reason}),
  z.strictObject({action:z.literal("withdraw"),id,reason}),
  z.strictObject({action:z.literal("mail")}),
  z.strictObject({action:z.enum(["retry","bounce"]),id}),
  z.strictObject({action:z.literal("room")}),
  z.strictObject({action:z.literal("save"),team:id,version:z.int().nonnegative(),
    project:z.string().max(90),idea:z.string().max(2200),link:z.union([z.literal(""),z.url({protocol:/^https$/}).max(500)])})
]);

export function csv(rows:Record<string,unknown>[]) {
  const columns=["reference","team","track","college","confirmed","size","status","review","created"];
  function cell(value:unknown){
    const text=String(value??"").replace(/[\u0000-\u001f\u007f]/g," ");
    return '"'+(/^[\s\u200b]*[=+@\-＝＋＠－]/u.test(text)?"'":"")+text.replaceAll('"','""')+'"';
  }
  return [columns.join(","),...rows.map(row=>columns.map(k=>cell(row[k])).join(","))].join("\r\n");
}

export default endpoint(["POST"],async request=>{
  const user=await identity(request);
  const command=commands.parse(await input(request,480000));
  const room=["room","save"].includes(command.action);
  if (!room && process.env.HACKWARTS_STAFF!=="on") throw new Failure(503,"staff_disabled");
  const mail=["mail","retry","bounce"].includes(command.action);
  const roster=["directory","workbook","decision"].includes(command.action);
  const rpc=room?"common_room":mail?"mail_support":roster?"roster_desk":["list","export","review","pause","schedule","publish","withdraw"].includes(command.action)?"event_desk":"admin_tools";
  const result=await provider("/rest/v1/rpc/"+rpc,user.token,{command:command.action==="mail"?{action:"list"}:command},["workbook","bulk","preview","announce"].includes(command.action)?30000:5000);
  if(!result.ok){
    const {code,message}=await result.json();
    if(code==="P0001"&&["pause_first","incomplete","protected_admin","already_admin","schedule_closed","audience_changed","invalid_batch"].includes(message))throw new Failure(409,message);
    if(code==="42501")throw new Failure(403,"forbidden");
    if(code==="P0001"||code==="23505")throw new Failure(409,"conflict");
    if(/^22|^23/.test(code))throw new Failure(422,"invalid_input");
    throw new Failure(503,"unavailable");
  }
  const data=await result.json();
  if(command.action==="workbook")return rosterFile(data,command.mode);
  if(command.action==="export")return new Response(csv(data),{headers:{
    "Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=hackwarts-entries.csv",
    "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  return json(data);
});
