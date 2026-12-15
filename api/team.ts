import { z } from "zod";
import { endpoint, Failure, input, json, provider } from "../server/http";
import { identity } from "../server/session";
import {phone} from "../server/phone";

const text = z.string().trim().min(1).max(180);
const id = z.uuid();
const profile = { name: text, phone, college: text, course: text,
  year: z.enum(["1st Year","2nd Year","3rd Year","4th Year","Postgraduate"]) };
const invite = { name: text, email: z.string().trim().toLowerCase().max(254).pipe(z.email()) };
const action = z.discriminatedUnion("action", [
  z.strictObject({ action:z.literal("accept"), id, ...profile, consent:z.literal("on") }),
  z.strictObject({ action:z.literal("profile"), ...profile }),
  z.strictObject({ action:z.literal("edit"), team:text, size:z.enum(["3","4","5"]).optional(), track:z.enum(["Innovate","Create","Automate","Beyond"]) }),
  z.strictObject({ action:z.literal("invite"), ...invite }),
  z.strictObject({ action:z.literal("replace"), id, ...invite }),
  z.strictObject({ action:z.enum(["decline","renew","cancel","remove"]), id }),
  z.strictObject({ action:z.literal("leave") })
]);

export default endpoint(["GET","POST"], async request => {
  const user = await identity(request);
  if (request.method === "POST" && process.env.HACKWARTS_REGISTRATION !== "on")
    throw new Failure(409,"locked");
  const command = request.method === "POST" ? action.parse(await input(request)) : { action:"read" };
  const res = await provider("/rest/v1/rpc/team_portal",user.token,{command});
  const data = await res.json();
  if (!res.ok) {
    if (data.code === "42501") throw new Failure(403,"unavailable");
    if (data.code === "23505") throw new Failure(409,"duplicate");
    if (data.code === "22023" || data.code === "22P02") throw new Failure(422,"invalid_input");
    if (data.code === "P0001" && ["stale","already_joined","locked","full","duplicate"].includes(data.message))
      throw new Failure(409,data.message);
    throw new Failure(503,"unavailable");
  }
  if (!Array.isArray(data?.invitations) || !("team" in data)) throw new Failure(503,"unavailable");
  return json(data);
});
