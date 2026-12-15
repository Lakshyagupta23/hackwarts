import { endpoint, json } from "../server/http";
export default endpoint(["GET"], async () => json({ status: "ok" }));
