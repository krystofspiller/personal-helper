import { createHash, timingSafeEqual } from "node:crypto";
import { enqueuePath, logPath } from "@personal-helper/shared";
import type { EnqueueRequest, EnqueueResponse } from "@personal-helper/shared";
import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { html } from "hono/html";
import { z } from "zod";
import type { Imdb, ImdbTitle } from "./imdb";
import type { AuditEntry, Queue, QueueItem } from "./queue";
import type { ReviewPage } from "./review-page";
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
  reviewPage: ReviewPage;
  /** Keeps accept-time processing alive after the HTTP response. Vercel supplies this. */
  waitUntil?: (task: Promise<unknown>) => void;
};

export function createApp(deps: Deps) {
  const app = new Hono();
  let chain = Promise.resolve();

  function processWhenIdle() {
    const run = chain.then(
      () => deps.queue.tryExclusive(() => processQueued(deps)),
      () => deps.queue.tryExclusive(() => processQueued(deps)),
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
    const processing = processWhenIdle().catch(() => undefined);
    deps.waitUntil?.(processing);
    return c.json({ accepted: true } satisfies EnqueueResponse);
  });

  app.on(["POST", "GET"], sweepPath, async (c) => {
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
      realm: "log",
      invalidUserMessage: () => "",
      verifyUser: (_username, password) => secretsMatch(password, deps.secret),
    }),
  );

  app.get(logPath, async (c) => {
    const urls = await deps.queue.waiting();
    const audit = await deps.queue.auditLog();
    return c.html(logPage(urls, audit));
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
  if (isNotAWork(title.titleType)) {
    await deps.queue.recordNotAWork({ imdbId: title.id });
    await deps.queue.remove(item.id);
    return;
  }
  const existing = await deps.watchList.findByImdbId(title.id);
  if (existing !== null) {
    const oldText = existing.notes;
    const corrected = replacedSeriesCount(title, oldText) ?? removedMovieCount(title, oldText);
    if (corrected !== null) {
      await deps.watchList.updateNotes(existing.imdbId, corrected);
      await deps.reviewPage.append({
        oldText,
        newText: corrected,
        watchListUrl: existing.link,
      });
      await deps.queue.recordNoteCorrection({
        imdbId: existing.imdbId,
        title: existing.title,
        watchListUrl: existing.link,
        oldText,
        newText: corrected,
      });
      await deps.queue.remove(item.id);
      return;
    }
    await deps.queue.recordSkip({
      imdbId: existing.imdbId,
      title: existing.title,
      watchListUrl: existing.link,
    });
    await deps.queue.remove(item.id);
    return;
  }
  const notes = notesFor(title);
  if (notes === null) {
    return;
  }
  const saved = await deps.watchList.add({
    imdbId: title.id,
    title: title.title,
    rating: title.rating,
    tags: tagsFor(title),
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

function isNotAWork(titleType: string) {
  return (
    titleType === "tvEpisode" ||
    titleType === "tvSpecial" ||
    titleType === "short" ||
    titleType === "video"
  );
}

function tagsFor(title: ImdbTitle) {
  const kind =
    title.titleType === "movie" || title.titleType === "tvMovie"
      ? "Movie"
      : title.titleType === "tvSeries" || title.titleType === "tvMiniSeries"
        ? "Series"
        : null;
  const korean = title.countries.includes("KR") ? "Korean" : null;
  return [...title.genres, ...(kind === null ? [] : [kind]), ...(korean === null ? [] : [korean])];
}

function notesFor(title: ImdbTitle) {
  const year = yearNotes(title);
  if (title.titleType === "movie" || title.titleType === "tvMovie") {
    return year;
  }
  if (
    (title.titleType === "tvSeries" || title.titleType === "tvMiniSeries") &&
    title.seasons !== null &&
    title.episodes !== null
  ) {
    const counts = seriesNotes(title.seasons, title.episodes);
    return year.length === 0 ? counts : `${year}, ${counts}`;
  }
  return null;
}

/** IMDb-style year range uses an en dash. */
const yearDash = "\u2013";

function yearNotes(title: ImdbTitle) {
  if (title.year === null) {
    return "";
  }
  const series = title.titleType === "tvSeries" || title.titleType === "tvMiniSeries";
  if (!series) {
    return String(title.year);
  }
  if (title.endYear === null) {
    return `${title.year}${yearDash}`;
  }
  if (title.endYear === title.year) {
    return String(title.year);
  }
  return `${title.year}${yearDash}${title.endYear}`;
}

const seasonEpisodeCount = /(\d+)\s+seasons?,\s+(\d+)\s+episodes?/;

function replacedSeriesCount(title: ImdbTitle, notes: string) {
  if (
    (title.titleType !== "tvSeries" && title.titleType !== "tvMiniSeries") ||
    title.seasons === null ||
    title.episodes === null
  ) {
    return null;
  }
  const phrase = seriesNotes(title.seasons, title.episodes);
  const found = seasonEpisodeCountIn(notes);
  if (found === null) {
    const kept = notes.trim();
    return kept.length === 0 ? phrase : `${kept} ${phrase}`;
  }
  if (found.seasons === title.seasons && found.episodes === title.episodes) {
    return null;
  }
  return notes.replace(seasonEpisodeCount, phrase);
}

function removedMovieCount(title: ImdbTitle, notes: string) {
  if (
    (title.titleType !== "movie" && title.titleType !== "tvMovie") ||
    seasonEpisodeCountIn(notes) === null
  ) {
    return null;
  }
  return notes.replace(seasonEpisodeCount, "").trim();
}

function seasonEpisodeCountIn(notes: string) {
  const match = seasonEpisodeCount.exec(notes);
  const seasons = match?.[1];
  const episodes = match?.[2];
  if (seasons === undefined || episodes === undefined) {
    return null;
  }
  return { seasons: Number(seasons), episodes: Number(episodes) };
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

function logPage(urls: ReadonlyArray<string>, audit: ReadonlyArray<AuditEntry>) {
  return html`<!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <title>Log</title>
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
  if (entry.outcome === "not-a-work") {
    return html`<li>Not a work ${entry.imdbId}</li>`;
  }
  if (entry.outcome === "note-correction") {
    return html`<li>
      Note correction <a href="${entry.watchListUrl}">${entry.title}</a> ${entry.oldText}
      ${entry.newText}
    </li>`;
  }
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
