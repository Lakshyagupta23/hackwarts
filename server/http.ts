import { z } from "zod";

export function json(body: object, status = 200, headers: HeadersInit = {}) {
  const h = new Headers(headers);
  h.set("Cache-Control", "private, no-store");
  h.set("X-Content-Type-Options", "nosniff");
  return Response.json(body, { status, headers: h });
}

export class Failure extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}

export function endpoint(methods: string[], handler: (request: Request) => Promise<Response>) {
  return { async fetch(request: Request): Promise<Response> {
    if (!methods.includes(request.method))
      return json({ error: "method_not_allowed" }, 405, { Allow: methods.join(", ") });
    try {
      if (request.method === "POST") {
        const origin = process.env.HACKWARTS_ORIGIN;
        if (!origin || request.headers.get("origin") !== origin)
          throw new Failure(403, "origin_denied");
        if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json")
          throw new Failure(415, "json_required");
      }
      return await handler(request);
    } catch (err) {
      if (err instanceof Failure) return json({ error: err.code }, err.status);
      if (err instanceof z.ZodError) return json({ error: "invalid_input" }, 422);
      return json({ error: "unavailable" }, 503);
    }
  }};
}

export async function input(request: Request, limit=16384): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > limit) throw new Failure(413, "too_large");
  const text = await request.text();
  if (Buffer.byteLength(text) > limit) throw new Failure(413, "too_large");
  try { return JSON.parse(text); } catch { throw new Failure(400, "invalid_json"); }
}

// All requests use the public project key and, for private reads, the user's
// verified session. No service-role credentials are needed by the web app.
export async function provider(path: string, token?: string, body?: object, timeout=5000): Promise<Response> {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key || !(base.startsWith("https://") ||
    /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base))) throw new Failure(503, "unavailable");
  const headers = new Headers({ apikey: key, "Content-Type": "application/json" });
  if (token) headers.set("Authorization", "Bearer " + token);
  const response = await fetch(new URL(path, base), {
    method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined,
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(timeout),
  });
  if (response.status === 429) throw new Failure(429, "rate_limited");
  if (response.status >= 500) throw new Failure(503, "unavailable");
  return response;
}
