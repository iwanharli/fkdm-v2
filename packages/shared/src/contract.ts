// API contract: input/output of every procedure. The API implements it;
// web and mobile call it without importing any server code.
import { oc } from "@orpc/contract";
import { z } from "zod";
import { userRoles } from "./enums.ts";

export const currentUser = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  email: z.email(),
  role: z.enum(userRoles),
  regionCode: z.string().nullable(),
});

export const contract = {
  ping: oc
    .input(z.object({ name: z.string().optional() }))
    .output(z.object({ message: z.string(), at: z.iso.datetime() })),

  me: oc.output(currentUser),
};

export type Contract = typeof contract;
