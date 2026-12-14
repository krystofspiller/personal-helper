import { createHash, timingSafeEqual } from "node:crypto";
import { enqueuePath, logPath } from "@personal-helper/shared";
import type { EnqueueRequest, EnqueueResponse } from "@personal-helper/shared";
import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { html } from "hono/html";
import { z } from "zod";
import type { Queue } from "./queue";

const enqueueBody: z.ZodType<EnqueueRequest> = z.object({
  url: z.string(),
  secret: z.string().min(1),
});

const imdbTitleUrl = z
  .url({
    protocol: /^https?$/,
    hostname: /^(?:.+\.)?imdb\.com$/i,
  })
  .refine((value) => /\/title\/tt\d+(?:\/|$)/.test(new URL(value).pathname.toLowerCase()));

export function createApp(deps: { queue: Queue; secret: string }) {
  const app = new Hono();

  app.post(enqueuePath, async (c) => {
    const body = await c.req.json().catch(() => null);
    const request = enqueueBody.safeParse(body);
    if (!request.success || !secretsMatch(request.data.secret, deps.secret)) {
      return c.json({ accepted: false } satisfies EnqueueResponse, 401);
    }
    if (!imdbTitleUrl.safeParse(request.data.url).success) {
      return c.json({ accepted: false } satisfies EnqueueResponse, 400);
    }
    await deps.queue.add(request.data.url);
    return c.json({ accepted: true } satisfies EnqueueResponse);
  });

  app.use(
    logPath,
    basicAuth({
      realm: "queue",
      invalidUserMessage: () => "",
      verifyUser: (_username, password) => secretsMatch(password, deps.secret),
    }),
  );

  app.get(logPath, async (c) => {
    const urls = await deps.queue.waiting();
    return c.html(queuePage(urls));
  });

  return app;
}

function queuePage(urls: ReadonlyArray<string>) {
  return html`<!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <title>Queue</title>
      </head>
      <body>
        <h1>Still waiting</h1>
        <ul>
          ${urls.map((url) => html`<li>${url}</li>`)}
        </ul>
      </body>
    </html>`;
}

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

function secretsMatch(given: string, expected: string) {
  if (expected.length === 0) {
    return false;
  }
  return timingSafeEqual(digest(given), digest(expected));
}
