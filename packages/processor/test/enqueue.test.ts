import type { EnqueueRequest } from "@personal-helper/shared";
import { expect, it } from "vitest";
import { createApp } from "../src/processor.js";

const secret = "shared-secret";
const shawshank = "https://www.imdb.com/title/tt0111161/";

function memoryQueue() {
  const urls: string[] = [];
  return {
    async add(url: string) {
      urls.push(url);
    },
    async waiting() {
      return urls;
    },
  };
}

function processor() {
  return createApp({ queue: memoryQueue(), secret });
}

it("accepts an IMDb title URL with the shared secret and shows it still waiting on the log", async () => {
  const app = processor();
  const request = { url: shawshank, secret } satisfies EnqueueRequest;

  const response = await app.request("/enqueue", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ accepted: true });

  const log = await app.request("/log", {
    headers: {
      authorization: `Basic ${Buffer.from(`log:${secret}`).toString("base64")}`,
    },
  });
  const html = await log.text();

  expect(log.status).toBe(200);
  expect(html).toContain("Still waiting");
  expect(html).toContain(shawshank);
});

it("rejects a missing secret and leaves the queue empty", async () => {
  const app = processor();

  const response = await app.request("/enqueue", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: shawshank }),
  });

  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ accepted: false });

  const log = await app.request("/log", {
    headers: {
      authorization: `Basic ${Buffer.from(`log:${secret}`).toString("base64")}`,
    },
  });

  expect(log.status).toBe(200);
  expect(await log.text()).not.toContain(shawshank);
});

it("rejects a wrong secret and leaves the queue empty", async () => {
  const app = processor();
  const request = { url: shawshank, secret: "wrong-secret" } satisfies EnqueueRequest;

  const response = await app.request("/enqueue", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });

  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ accepted: false });

  const log = await app.request("/log", {
    headers: {
      authorization: `Basic ${Buffer.from(`log:${secret}`).toString("base64")}`,
    },
  });

  expect(await log.text()).not.toContain(shawshank);
});

it("rejects a person URL and leaves the queue empty", async () => {
  const app = processor();
  const person = "https://www.imdb.com/name/nm0000151/";
  const request = { url: person, secret } satisfies EnqueueRequest;

  const response = await app.request("/enqueue", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });

  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ accepted: false });

  const log = await app.request("/log", {
    headers: {
      authorization: `Basic ${Buffer.from(`log:${secret}`).toString("base64")}`,
    },
  });

  expect(await log.text()).not.toContain(person);
});

it("shows nothing on the log when the shared secret is missing or wrong", async () => {
  const app = processor();
  const queued = await app.request("/enqueue", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: shawshank, secret } satisfies EnqueueRequest),
  });
  expect(queued.status).toBe(200);

  const missing = await app.request("/log");
  expect(missing.status).toBe(401);
  expect(await missing.text()).toBe("");

  const wrong = await app.request("/log", {
    headers: {
      authorization: `Basic ${Buffer.from("log:wrong-secret").toString("base64")}`,
    },
  });
  expect(wrong.status).toBe(401);
  expect(await wrong.text()).toBe("");
});

it("rejects a search URL, a list URL, and a non-IMDb URL", async () => {
  const app = processor();
  const refused = [
    "https://www.imdb.com/find/?q=shawshank",
    "https://www.imdb.com/list/ls000000001/",
    "https://example.com/title/tt0111161/",
    "https://imdb.com.evil.example/title/tt0111161/",
  ];

  for (const url of refused) {
    const response = await app.request("/enqueue", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url, secret } satisfies EnqueueRequest),
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ accepted: false });
  }

  const log = await app.request("/log", {
    headers: {
      authorization: `Basic ${Buffer.from(`log:${secret}`).toString("base64")}`,
    },
  });
  const html = await log.text();
  for (const url of refused) {
    expect(html).not.toContain(url);
  }
});

it("accepts a title URL on an imdb.com subdomain and keeps the page URL", async () => {
  const app = processor();
  const page = "https://m.imdb.com/title/tt0137523/?ref_=nv_sr_srsg_0";

  const response = await app.request("/enqueue", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: page, secret } satisfies EnqueueRequest),
  });

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ accepted: true });

  const log = await app.request("/log", {
    headers: {
      authorization: `Basic ${Buffer.from(`log:${secret}`).toString("base64")}`,
    },
  });
  expect(await log.text()).toContain(page);
});

it("leaves two queue items when the same title is enqueued twice", async () => {
  const app = processor();
  const request = { url: shawshank, secret } satisfies EnqueueRequest;
  const send = () =>
    app.request("/enqueue", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    });

  expect((await send()).status).toBe(200);
  expect((await send()).status).toBe(200);

  const log = await app.request("/log", {
    headers: {
      authorization: `Basic ${Buffer.from(`log:${secret}`).toString("base64")}`,
    },
  });
  expect((await log.text()).match(/tt0111161/g)).toHaveLength(2);
});
