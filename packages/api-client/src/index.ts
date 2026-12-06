import type { Contract } from "@fkdm/shared";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { ContractRouterClient } from "@orpc/contract";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";

export function createApiClient(baseUrl: string) {
  const link = new RPCLink({
    url: `${baseUrl}/rpc`,
    fetch: (req, init) => fetch(req, { ...init, credentials: "include" }),
  });
  const client: ContractRouterClient<Contract> = createORPCClient(link);
  return { client, orpc: createTanstackQueryUtils(client) };
}
