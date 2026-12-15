import { z } from "zod";
import { endpoint, Failure, input, json, provider } from "../server/http";
import { identity, renew, requireAuth, sessionResponse, signOut } from "../server/session";

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const actions = z.discriminatedUnion("action", [
  z.strictObject({action:z.literal("send"), email}),
  z.strictObject({action:z.literal("verify"), email, code:z.string().regex(/^\d{6,10}$/)}),
  z.strictObject({action:z.literal("refresh")}),
  z.strictObject({action:z.literal("logout")})
]);

export default endpoint(["GET","POST"], async request => {
  if (request.method === "GET") return json({email:(await identity(request)).email});
  const action = actions.parse(await input(request));
  requireAuth();
  if (action.action === "logout") return signOut(request);
  if (action.action === "refresh") return renew(request);
  // During setup only invited or reserved accounts and active admins may request a code.
  // The database verifies role and session independently on every admin request.
  let general=process.env.HACKWARTS_EMAIL_AUTH==="on";
  const proof=process.env.HACKWARTS_LOGIN_KEY;
  let scope="none";
  if(!general&&proof){
    const result=await provider("/rest/v1/rpc/login_scope",undefined,{proof,address:action.email});
    if(!result.ok)throw new Failure(503,"unavailable");
    scope=await result.json();
    general=scope==="public";
  }
  const staff=process.env.HACKWARTS_STAFF==="on" && (proof?
    ["admin","invite"].includes(scope):action.email===process.env.HACKWARTS_SETUP_EMAIL?.trim().toLowerCase());
  if (!general && !staff) {
    if (action.action==="send" && process.env.HACKWARTS_STAFF==="on" && (proof||process.env.HACKWARTS_SETUP_EMAIL))
      return json({sent:true},202); // Do not disclose which address has access.
    throw new Failure(503,"email_sign_in_disabled");
  }
  if (action.action === "send") {
    const result = await provider("/auth/v1/otp", undefined, {email:action.email,create_user:general||scope==="invite"},12000);
    if (!result.ok) throw new Failure(503,"delivery_unavailable");
    return json({sent:true},202);
  }
  return sessionResponse(await provider("/auth/v1/verify",undefined,
    {type:"email",email:action.email,token:action.code}));
});
