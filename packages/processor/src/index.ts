import { Hono } from "hono";
import { neonQueue } from "./neon-queue.js";
import { createApp } from "./processor.js";

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;

const app: Hono = createApp({
  queue: neonQueue(env?.DATABASE_URL ?? ""),
  secret: env?.SHARED_SECRET ?? "",
});

export default app;
