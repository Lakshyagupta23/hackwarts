import {z} from "zod";
import {endpoint,Failure,json,provider} from "../server/http";
import {identity} from "../server/session";

const round=z.enum(["round1","final"]);
const team=z.uuid();
const version=z.int().nonnegative();
const short=z.string().max(500);
const prose=z.string().max(2200);
const fields=z.strictObject({project:z.string().max(120),problem:prose,solution:prose,originality:prose,
  stack:short,repository:short,prototype:short,presentation:short,demo:short});
export const submissionCommand=z.discriminatedUnion("action",[
  z.strictObject({action:z.literal("read"),round}),
  z.strictObject({action:z.literal("schedule"),round}),
  z.strictObject({action:z.literal("save"),team,round,version,fields,file:z.uuid().nullable()}),
  z.strictObject({action:z.enum(["history","freeze"]),round,team,version}),
  z.strictObject({action:z.literal("window"),round,open:z.iso.datetime({offset:true}),close:z.iso.datetime({offset:true}),
    reason:z.string().trim().min(5).max(220)}),
  z.strictObject({action:z.literal("inspect"),round,entry:z.uuid()}),
  z.strictObject({action:z.literal("upload"),round,team,mime:z.literal("application/pdf"),data:z.string().max(2796204)}),
  z.strictObject({action:z.literal("download"),round,team,file:z.uuid()})
]);
export const maxBody=2800000;

export default endpoint(["POST"],async request=>{
  if(process.env.HACKWARTS_SUBMISSIONS!=="on")throw new Failure(503,"submissions_disabled");
  const user=await identity(request);
  if(Number(request.headers.get("content-length"))>maxBody)throw new Failure(413,"too_large");
  const raw=await request.text();
  if(Buffer.byteLength(raw)>maxBody)throw new Failure(413,"too_large");
  let value;
  try { value=JSON.parse(raw); } catch { throw new Failure(400,"invalid_json"); }
  const command=submissionCommand.parse(value);
  if(["inspect","window","schedule"].includes(command.action)&&process.env.HACKWARTS_STAFF!=="on")
    throw new Failure(403,"forbidden");
  const files=["upload","download","inspect"].includes(command.action);
  const res=files?await provider("/functions/v1/project-files",user.token,command,30000):
    await provider("/rest/v1/rpc/project_portal",user.token,{command});
  const data=await res.json();
  if(!res.ok){
    if(data.code==="42501"||[401,403].includes(res.status))throw new Failure(403,"forbidden");
    const error=files?data.error:data.message;
    if((res.status===409||data.code==="P0001")&&["conflict","locked","incomplete","file_limit"].includes(error))
      throw new Failure(409,error);
    if(res.status===422||/^22|^23/.test(data.code))throw new Failure(422,"invalid_input");
    throw new Failure(503,"unavailable");
  }
  return json(data);
});
