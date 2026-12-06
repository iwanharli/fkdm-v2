import { createApiClient } from "@fkdm/api-client";

export const { client: api, orpc } = createApiClient(
  process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000",
);
