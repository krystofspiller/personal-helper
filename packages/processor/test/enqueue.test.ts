import type { EnqueueRequest } from "@personal-helper/shared";
import { expect, it } from "vitest";
import { createApp } from "../src/processor";

const secret = "shared-secret";
const shawshank = "https://www.imdb.com/title/tt0111161/";

function memoryQueue() {
  const items: Array<{ id: number; url: string }> = [];
  let nextId = 1;
  let processing = false;
  return {
    async add(url: string) {
      items.push({ id: nextId, url });
      nextId += 1;
    },
    async waiting() {
      return items.map((item) => item.url);
    },
    async pending() {
      return items.map((item) => ({ id: item.id, url: item.url }));
    },
    async remove(id: number) {
      const index = items.findIndex((item) => item.id === id);
      if (index >= 0) {
        items.splice(index, 1);
      }
    },
    async recordAdd() {
      return undefined;
    },
    async recordSkip() {
      return undefined;
    },
    async recordNoteCorrection() {
      return undefined;
    },
    async recordNotAWork() {
      return undefined;
    },
    async auditLog() {
      return [];
    },
    async tryExclusive(work: () => Promise<void>) {
      if (processing) {
        return false;
      }
      processing = true;
      try {
        await work();
        return true;
      } finally {
        processing = false;
      }
    },
  };
}

function processor() {
  return createApp({
    queue: memoryQueue(),
    secret,
    // Processing starts after accept. A failed read leaves the page waiting.
    imdb: {
      async title() {
        throw new Error("IMDb was called");
      },
    },
    watchList: {
      async findByImdbId() {
        throw new Error("watch list was called");
      },
      async add() {
        throw new Error("watch list was called");
      },
      async updateNotes() {
        throw new Error("watch list was called");
      },
    },
    reviewPage: {
      async append() {
        throw new Error("review page was called");
      },
    },
  });
}

function basic(password: string) {
  return `Basic ${Buffer.from(`log:${password}`).toString("base64")}`;
}

function postEnqueue(app: ReturnType<typeof processor>, body: unknown) {
  return app.request("/enqueue", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function readLog(app: ReturnType<typeof processor>, password = secret) {
  return app.request("/log", { headers: { authorization: basic(password) } });
}

it("accepts an IMDb title URL with the shared secret and shows it still waiting on the log", async () => {
  const app = processor();
  const request = { url: shawshank, secret } satisfies EnqueueRequest;

  const response = await postEnqueue(app, request);

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ accepted: true });

  const log = await readLog(app);
  const html = await log.text();

  expect(log.status).toBe(200);
  expect(html).toContain("<title>Log</title>");
  expect(html).toContain("Still waiting");
  expect(html).toContain(shawshank);
});

it("rejects a missing secret and leaves the queue empty", async () => {
  const app = processor();

  const response = await postEnqueue(app, { url: shawshank });

  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ accepted: false });

  const log = await readLog(app);
  expect(log.status).toBe(200);
  expect(await log.text()).not.toContain(shawshank);
});

it("rejects a wrong secret and leaves the queue empty", async () => {
  const app = processor();
  const request = { url: shawshank, secret: "wrong-secret" } satisfies EnqueueRequest;

  const response = await postEnqueue(app, request);

  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ accepted: false });
  expect(await (await readLog(app)).text()).not.toContain(shawshank);
});

it("rejects a person URL and leaves the queue empty", async () => {
  const app = processor();
  const person = "https://www.imdb.com/name/nm0000151/";
  const request = { url: person, secret } satisfies EnqueueRequest;

  const response = await postEnqueue(app, request);

  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ accepted: false });
  expect(await (await readLog(app)).text()).not.toContain(person);
});

it("shows nothing on the log when the shared secret is missing or wrong", async () => {
  const app = processor();
  const queued = await postEnqueue(app, { url: shawshank, secret } satisfies EnqueueRequest);
  expect(queued.status).toBe(200);

  const missing = await app.request("/log");
  expect(missing.status).toBe(401);
  expect(await missing.text()).toBe("");

  const wrong = await readLog(app, "wrong-secret");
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
    const response = await postEnqueue(app, { url, secret } satisfies EnqueueRequest);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ accepted: false });
  }

  const html = await (await readLog(app)).text();
  for (const url of refused) {
    expect(html).not.toContain(url);
  }
});

it("accepts a title URL whose path has a language prefix", async () => {
  const app = processor();
  const page = "https://www.imdb.com/de/title/tt0093409/";

  const response = await postEnqueue(app, { url: page, secret } satisfies EnqueueRequest);

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ accepted: true });
  expect(await (await readLog(app)).text()).toContain(page);
});

it("accepts a title URL on an imdb.com subdomain and keeps the page URL", async () => {
  const app = processor();
  const page = "https://m.imdb.com/title/tt0137523/?ref_=nv_sr_srsg_0";

  const response = await postEnqueue(app, { url: page, secret } satisfies EnqueueRequest);

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ accepted: true });
  expect(await (await readLog(app)).text()).toContain(page);
});

it("escapes a queued URL on the queue page", async () => {
  const app = processor();
  const page = "https://www.imdb.com/title/tt0111161/?a=1&b=<2>";

  const response = await postEnqueue(app, { url: page, secret } satisfies EnqueueRequest);

  expect(response.status).toBe(200);
  expect(await (await readLog(app)).text()).toContain("a=1&amp;b=&lt;2&gt;");
});

it("leaves two queue items when the same work is enqueued twice", async () => {
  const app = processor();
  const request = { url: shawshank, secret } satisfies EnqueueRequest;

  expect((await postEnqueue(app, request)).status).toBe(200);
  expect((await postEnqueue(app, request)).status).toBe(200);
  expect((await (await readLog(app)).text()).match(/tt0111161/g)).toHaveLength(2);
});
