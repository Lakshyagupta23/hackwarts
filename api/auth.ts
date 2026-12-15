import { z } from "zod";
import { endpoint, Failure, input, json, provider } from "../server/http";
import { identity, renew, requireAuth, sessionResponse, signOut } from "../server/session";

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const actions = z.discriminatedUnion("action", [
  z.strictObject({action:z.literal("send"), email}),
  z.strictObject({action:z.literal("verify"), email, code:z.string().regex(/^\d{6,10}$/)}),
  z.strictObject({action:z.literal("enroll")}),
  z.strictObject({action:z.literal("step_up"),code:z.string().regex(/^\d{6}$/),enrollment:z.uuid().optional()}),
  z.strictObject({action:z.literal("refresh")}),
  z.strictObject({action:z.literal("logout")})
]);

export default endpoint(["GET","POST"], async request => {
  if (request.method === "GET") return json({email:(await identity(request)).email});
  const action = actions.parse(await input(request));
  requireAuth();
  // During private setup only a pre-issued code for the designated account
  // can be verified. The public API still cannot send email or grant a role.
  const setup = action.action==="verify" && process.env.HACKWARTS_STAFF==="on" &&
    action.email===process.env.HACKWARTS_SETUP_EMAIL?.trim().toLowerCase();
  if ((action.action==="send"||action.action==="verify") && !setup && process.env.HACKWARTS_EMAIL_AUTH!=="on")
    throw new Failure(503,"email_sign_in_disabled");
  if (action.action === "step_up" || action.action === "enroll") {
    if (process.env.HACKWARTS_STAFF !== "on") throw new Failure(503,"staff_disabled");
    const {token} = await identity(request);
    const profile = await provider("/auth/v1/user",token);
    if (!profile.ok) throw new Failure(401,"sign_in_required");
    const factors = z.array(z.object({id:z.uuid(),status:z.string(),factor_type:z.string()}))
      .safeParse((await profile.json()).factors);
    const enrolled = factors.data?.find(f=>f.status==="verified" && f.factor_type==="totp");
    if(action.action==="enroll"){
      if(enrolled)throw new Failure(409,"already_enrolled");
      const access=await provider("/rest/v1/rpc/can_enroll_staff",token,{});
      if(!access.ok||await access.json()!==true)throw new Failure(403,"staff_required");
      const enrollment=await provider("/auth/v1/factors",token,{factor_type:"totp",issuer:"Hackwarts"});
      if(!enrollment.ok)throw new Failure(409,"enrollment_failed");
      const data=z.object({id:z.uuid(),totp:z.object({secret:z.string().regex(/^[A-Z2-7]+=*$/i)})}).parse(await enrollment.json());
      return json({id:data.id,secret:data.totp.secret});
    }
    const factor = enrolled || factors.data?.find(f=>f.status==="unverified"&&f.factor_type==="totp"&&f.id===action.enrollment);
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
