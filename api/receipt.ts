import { endpoint, Failure, json, provider } from "../server/http";
import { identity } from "../server/session";

export default endpoint(["GET"], async request => {
  const user = await identity(request);
  const result = await provider("/rest/v1/registrations?select=reference,status,created_at&leader_id=eq." +
    user.id + "&order=created_at.desc&limit=1",user.token);
  if (!result.ok) throw new Failure(503,"unavailable");
  const row = (await result.json())[0];
  if (!row) throw new Failure(404,"no_receipt");
  return json({reference:row.reference,status:row.status,createdAt:row.created_at});
});
