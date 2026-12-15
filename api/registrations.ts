import { z } from "zod";
import { endpoint, input, Failure, json, provider } from "../server/http";
import { identity } from "../server/session";
import {phone} from "../server/phone";

const name = z.string().trim().min(1).max(180);
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const form = z.strictObject({
  clientToken:z.uuid(), name, email, phone, college:name, course:name, team:name,
  year:z.enum(["1st Year","2nd Year","3rd Year","4th Year","Postgraduate"]),
  size:z.enum(["3","4","5"]), track:z.enum(["Innovate","Create","Automate","Beyond"]),
  consent:z.literal("on"), m2n:name, m2e:email, m3n:name, m3e:email,
  m4n:name.optional(), m4e:email.optional(), m5n:name.optional(), m5e:email.optional()
});

export function registrationPayload(body:unknown,address:string){
  const {size,m2n,m2e,m3n,m3e,m4n,m4e,m5n,m5e,...leader} = form.parse(body);
  if (leader.email !== address) throw new Failure(403,"identity_mismatch");
  const members = [{name:m2n,email:m2e},{name:m3n,email:m3e}];
  for (const [n,e] of [[m4n,m4e],[m5n,m5e]]) {
    if (members.length < Number(size)-1) {
      if (!n || !e) throw new Failure(422,"missing_member");
      members.push({name:n,email:e});
    } else if (n || e) throw new Failure(422,"extra_member");
  }
  if (new Set([leader.email,...members.map(m=>m.email)]).size !== Number(size))
    throw new Failure(422,"duplicate_member");
  return {...leader,members};
}

export default endpoint(["POST"], async request => {
  if (process.env.HACKWARTS_REGISTRATION !== "on") throw new Failure(503,"registration_disabled");
  const user = await identity(request);
  const payload=registrationPayload(await input(request),user.email);
  const response = await provider("/rest/v1/rpc/register_team",user.token,{payload});
  const data = await response.json();
  if (!response.ok) {
    if (data.code === "23505") throw new Failure(409,"entry_conflict");
    if (data.code === "P0001") throw new Failure(409,"closed");
    if (data.code === "42501") throw new Failure(403,"identity_mismatch");
    if (["22023","23514","22P02"].includes(data.code)) throw new Failure(422,"invalid_input");
    throw new Failure(503,"unavailable");
  }
  if (typeof data?.reference !== "string" || !data.reference.trim()) throw new Failure(503,"unconfirmed");
  return json({reference:data.reference},data.replayed ? 200 : 201);
});
