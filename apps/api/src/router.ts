import { z } from "@fkdm/shared";
import { os } from "@orpc/server";

export const router = {
  ping: os.input(z.object({ name: z.string().optional() })).handler(({ input }) => ({
    message: `pong${input.name ? `, ${input.name}` : ""}`,
    at: new Date().toISOString(),
  })),
};

export type Router = typeof router;
