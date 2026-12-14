import type { Hono } from "hono";
import { env } from "./env";
import { neonQueue } from "./neon-queue";
import { createApp } from "./processor";

const app: Hono = createApp({
  queue: neonQueue(env.DATABASE_URL),
  secret: env.SHARED_SECRET,
});

export default app;
