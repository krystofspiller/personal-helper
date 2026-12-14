import { z } from "zod";

const runtimeEnv = z.object({
  DATABASE_URL: z.string().min(1),
  SHARED_SECRET: z.string().min(1),
});

export const env = runtimeEnv.parse({
  DATABASE_URL: process.env["DATABASE_URL"],
  SHARED_SECRET: process.env["SHARED_SECRET"],
});
