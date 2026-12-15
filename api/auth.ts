import { z } from "zod";
import { endpoint, Failure, input, json, provider } from "../server/http";
import { identity, renew, requireAuth, sessionResponse, signOut } from "../server/session";

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const actions = z.discriminatedUnion("action", [
  z.strictObject({action:z.literal("send"), email}),
  z.strictObject({action:z.literal("verify"), email, code:z.string().regex(/^\d{6}$/)}),
  z.strictObject({action:z.literal("step_up"),code:z.string().regex(/^\d{6}$/)}),
  z.strictObject({action:z.literal("refresh")}),
  z.strictObject({action:z.literal("logout")})
]);

export default endpoint(["GET","POST"], async request => {
  if (request.method === "GET") return json({email:(await identity(request)).email});
  const action = actions.parse(await input(request));
  requireAuth();
  if (action.action === "step_up") {
    if (process.env.HACKWARTS_STAFF !== "on") throw new Failure(503,"staff_disabled");
    const {token} = await identity(request);
    const profile = await provider("/auth/v1/user",token);
    if (!profile.ok) throw new Failure(401,"sign_in_required");
    const factors = z.array(z.object({id:z.uuid(),status:z.string(),factor_type:z.string()}))
      .safeParse((await profile.json()).factors);
    const factor = factors.data?.find(f=>f.status==="verified" && f.factor_type==="totp");
    if (!factor) throw new Failure(403,"factor_required");
    const path = "/auth/v1/factors/"+factor.id;
    const challenge = await provider(path+"/challenge",token,{});
    if (!challenge.ok) throw new Failure(403,"challenge_failed");
    const challenge_id = z.uuid().parse((await challenge.json()).id);
    return sessionResponse(await provider(path+"/verify",token,{challenge_id,code:action.code}));
  }
  if (action.action === "logout") return signOut(request);
  if (action.action === "refresh") return renew(request);
  if (action.action === "send") {
    const result = await provider("/auth/v1/otp", undefined, {email:action.email,create_user:true});
    if (!result.ok) throw new Failure(503,"delivery_unavailable");
    return json({sent:true},202);
  }
  return sessionResponse(await provider("/auth/v1/verify",undefined,
    {type:"email",email:action.email,token:action.code}));
});
