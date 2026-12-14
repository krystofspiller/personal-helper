import { Hono } from "hono";
import { env } from "./env.js";
import { neonQueue } from "./neon-queue.js";
import { createApp } from "./processor.js";

const app: Hono = createApp({
  queue: neonQueue(env.DATABASE_URL),
  secret: env.SHARED_SECRET,
});

export default app;
