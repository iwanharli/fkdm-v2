import type { Router } from "@fkdm/api/router";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { RouterClient } from "@orpc/server";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";

export function createApiClient(baseUrl: string) {
  const link = new RPCLink({
    url: `${baseUrl}/rpc`,
    fetch: (req, init) => fetch(req, { ...init, credentials: "include" }),
  });
  const client: RouterClient<Router> = createORPCClient(link);
  return { client, orpc: createTanstackQueryUtils(client) };
}
