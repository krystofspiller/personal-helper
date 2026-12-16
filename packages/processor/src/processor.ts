import { createHash, timingSafeEqual } from "node:crypto";
import { enqueuePath, logPath } from "@personal-helper/shared";
import type { EnqueueRequest, EnqueueResponse } from "@personal-helper/shared";
import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { html } from "hono/html";
import { z } from "zod";
import type { Imdb, ImdbTitle } from "./imdb";
import type { AuditEntry, Queue, QueueItem } from "./queue";
import type { WatchList } from "./watch-list";

const sweepPath = "/sweep";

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

const titleId = /\/title\/(tt\d+)(?:\/|$)/i;

type Deps = {
  queue: Queue;
  secret: string;
  imdb: Imdb;
  watchList: WatchList;
};

export function createApp(deps: Deps) {
  const app = new Hono();
  let chain = Promise.resolve();

  function processWhenIdle() {
    const run = chain.then(
      () => processQueued(deps),
      () => processQueued(deps),
    );
    chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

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
    void processWhenIdle().catch(() => undefined);
    return c.json({ accepted: true } satisfies EnqueueResponse);
  });

  app.post(sweepPath, async (c) => {
    const header = c.req.header("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
    if (!secretsMatch(token, deps.secret)) {
      return c.text("", 401);
    }
    await processWhenIdle();
    return c.text("", 200);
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
    const audit = await deps.queue.auditLog();
    return c.html(queuePage(urls, audit));
  });

  return app;
}

async function processQueued(deps: Deps) {
  const items = await deps.queue.pending();
  for (const item of items) {
    try {
      await processItem(deps, item);
    } catch {
      // A failed read or write leaves the item queued and records no success.
    }
  }
}

async function processItem(deps: Deps, item: QueueItem) {
  const id = imdbId(item.url);
  if (id === null) {
    return;
  }
  const title = await deps.imdb.title(id);
  const notes = notesFor(title);
  if (notes === null) {
    return;
  }
  const existing = await deps.watchList.findByImdbId(title.id);
  if (existing !== null) {
    if (seriesCountIsRight(title, existing.notes)) {
      await deps.queue.recordSkip({
        imdbId: existing.imdbId,
        title: existing.title,
        watchListUrl: existing.link,
      });
      await deps.queue.remove(item.id);
    }
    return;
  }
  const saved = await deps.watchList.add({
    imdbId: title.id,
    title: title.title,
    rating: title.rating,
    tags: title.genres,
    notes,
    body: item.url,
  });
  await deps.queue.recordAdd({
    imdbId: saved.imdbId,
    title: saved.title,
    watchListUrl: saved.link,
  });
  await deps.queue.remove(item.id);
}

function notesFor(title: ImdbTitle) {
  if (title.titleType === "movie" || title.titleType === "tvMovie") {
    return "";
  }
  if (
    (title.titleType === "tvSeries" || title.titleType === "tvMiniSeries") &&
    title.seasons !== null &&
    title.episodes !== null
  ) {
    return seriesNotes(title.seasons, title.episodes);
  }
  return null;
}

const seasonEpisodeCount = /(\d+)\s+seasons?,\s+(\d+)\s+episodes?/;

function seriesCountIsRight(title: ImdbTitle, notes: string) {
  if (
    (title.titleType !== "tvSeries" && title.titleType !== "tvMiniSeries") ||
    title.seasons === null ||
    title.episodes === null
  ) {
    return false;
  }
  const match = seasonEpisodeCount.exec(notes);
  const seasons = match?.[1];
  const episodes = match?.[2];
  if (seasons === undefined || episodes === undefined) {
    return false;
  }
  return Number(seasons) === title.seasons && Number(episodes) === title.episodes;
}

function seriesNotes(seasons: number, episodes: number) {
  const seasonWord = seasons === 1 ? "season" : "seasons";
  const episodeWord = episodes === 1 ? "episode" : "episodes";
  return `${seasons} ${seasonWord}, ${episodes} ${episodeWord}`;
}

function imdbId(pageUrl: string) {
  let pathname: string;
  try {
    pathname = new URL(pageUrl).pathname;
  } catch {
    return null;
  }
  const id = titleId.exec(pathname)?.[1];
  return id === undefined ? null : id.toLowerCase();
}

function queuePage(urls: ReadonlyArray<string>, audit: ReadonlyArray<AuditEntry>) {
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
        <h1>Audit log</h1>
        <ul>
          ${audit.map((entry) => auditItem(entry))}
        </ul>
      </body>
    </html>`;
}

function auditItem(entry: AuditEntry) {
  const label = entry.outcome === "skip" ? "Skipped" : "Added";
  return html`<li>${label} <a href="${entry.watchListUrl}">${entry.title}</a></li>`;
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
