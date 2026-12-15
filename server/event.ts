import { Failure, provider } from "./http";
import { z } from "zod";

export const slug = "hackwarts-2027";
const schema = z.object({
  slug: z.literal(slug), title: z.string(), opens_at: z.string(), closes_at: z.string(),
  starts_at: z.string(), ends_at: z.string(), registration_enabled: z.boolean(), student_login:z.boolean().optional()
});
export async function readEvent() {
  const res = await provider("/rest/v1/events?slug=eq." + slug +
    "&select=slug,title,opens_at,closes_at,starts_at,ends_at,registration_enabled,student_login&limit=1");
  if (!res.ok) throw new Failure(503, "unavailable");
  const data = schema.safeParse((await res.json())[0]);
  if (!data.success) throw new Failure(503, "unavailable");
  const email_sign_in=process.env.HACKWARTS_AUTH==="on" && (process.env.HACKWARTS_EMAIL_AUTH==="on" || data.data.student_login===true);
  return { ...data.data, email_sign_in, registration_enabled: data.data.registration_enabled &&
    process.env.HACKWARTS_REGISTRATION === "on" && process.env.HACKWARTS_AUTH === "on" };
}
