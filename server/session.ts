import { z } from "zod";
import { Failure, json, provider } from "./http";

export function requireAuth() {
  if (process.env.HACKWARTS_AUTH !== "on") throw new Failure(503, "auth_disabled");
}

const access = "__Host-hw_access";
const refresh = "__Host-hw_refresh";
function cookie(request: Request, name: string) {
  const value = request.headers.get("cookie")?.split(";").map(c => c.trim())
    .find(c => c.startsWith(name + "="))?.slice(name.length + 1);
  if (!value || !/^[A-Za-z0-9._~-]+$/.test(value)) throw new Failure(401, "sign_in_required");
  return value;
}

function setCookie(response: Response, name: string, value: string, age: number) {
  response.headers.append("Set-Cookie",
    name + "=" + value + "; Max-Age=" + age + "; HttpOnly; Secure; SameSite=Lax; Path=/");
}

const sessionSchema = z.object({
  access_token: z.string().regex(/^[\w.-]+$/), refresh_token: z.string().regex(/^[\w.~-]+$/),
  expires_in: z.number().int().positive(), user: z.object({email: z.email(), email_confirmed_at: z.string().min(1)})
});

export async function sessionResponse(upstream: Response) {
  if (!upstream.ok) throw new Failure(401, "invalid_or_expired");
  const session = sessionSchema.parse(await upstream.json());
  const response = json({ email: session.user.email });
  setCookie(response, access, session.access_token, session.expires_in);
  setCookie(response, refresh, session.refresh_token, 604800);
  return response;
}

export async function renew(request: Request) {
  return sessionResponse(await provider("/auth/v1/token?grant_type=refresh_token", undefined,
    {refresh_token: cookie(request, refresh)}));
}

export async function signOut(request: Request) {
  let revoked = false;
  try {
    let token: string;
    try { token = cookie(request, access); }
    catch {
      const res = await provider("/auth/v1/token?grant_type=refresh_token", undefined,
        { refresh_token: cookie(request, refresh) });
      if (!res.ok) throw new Error();
      token = sessionSchema.parse(await res.json()).access_token;
    }
    revoked = (await provider("/auth/v1/logout?scope=local", token, {})).ok;
  } catch { /* Always clear this browser's cookies, even when Auth is down. */ }
  const response = json({ signedOut: true, revoked });
  setCookie(response, access, "", 0);
  setCookie(response, refresh, "", 0);
  return response;
}

export async function identity(request: Request) {
  requireAuth();
  const token = cookie(request, access);
  const res = await provider("/auth/v1/user", token);
  if (!res.ok) throw new Failure(401, "sign_in_required");
  const data = z.object({ id:z.uuid(), email:z.email(), email_confirmed_at:z.string().min(1) })
    .safeParse(await res.json());
  if (!data.success) throw new Failure(401, "sign_in_required");
  return {id: data.data.id, email: data.data.email.toLowerCase(), token};
}
