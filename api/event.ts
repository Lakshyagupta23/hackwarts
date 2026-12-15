import { endpoint, json } from "../server/http";
import { readEvent } from "../server/event";
export default endpoint(["GET"], async () => json(await readEvent()));
