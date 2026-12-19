import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { EnqueueRequest } from "@personal-helper/shared";
import { expect, it, vi } from "vitest";
import { z } from "zod";
import { createApp } from "../src/processor";

const secret = "shared-secret";
const shawshankUrl = "https://www.imdb.com/title/tt0111161/";
const shawshankLink = "https://www.notion.so/shawshank";

type ImdbTitle = {
  id: string;
  title: string;
  rating: number | null;
  genres: ReadonlyArray<string>;
  titleType: string;
  year: number | null;
  endYear: number | null;
  countries: ReadonlyArray<string>;
  seasons: number | null;
  episodes: number | null;
};

type WatchListEntry = {
  imdbId: string;
  title: string;
  rating: number | null;
  tags: ReadonlyArray<string>;
  notes: string;
  body: string;
  link: string;
};

function memoryQueue() {
  const items: Array<{ id: number; url: string }> = [];
  const audit: Array<
    | {
        outcome: "add" | "skip";
        imdbId: string;
        title: string;
        watchListUrl: string;
      }
    | {
        outcome: "note-correction";
        imdbId: string;
        title: string;
        watchListUrl: string;
        oldText: string;
        newText: string;
      }
    | { outcome: "not-a-work"; imdbId: string }
  > = [];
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
    async recordAdd(entry: { imdbId: string; title: string; watchListUrl: string }) {
      audit.unshift({ ...entry, outcome: "add" });
    },
    async recordSkip(entry: { imdbId: string; title: string; watchListUrl: string }) {
      audit.unshift({ ...entry, outcome: "skip" });
    },
    async recordNoteCorrection(entry: {
      imdbId: string;
      title: string;
      watchListUrl: string;
      oldText: string;
      newText: string;
    }) {
      audit.unshift({ ...entry, outcome: "note-correction" });
    },
    async recordNotAWork(entry: { imdbId: string }) {
      audit.unshift({ outcome: "not-a-work", imdbId: entry.imdbId });
    },
    async auditLog() {
      return audit;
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

function watchList(links: Readonly<Record<string, string>>) {
  const entries: Array<WatchListEntry> = [];
  return {
    entries,
    async findByImdbId(imdbId: string) {
      const entry = entries.find((item) => item.imdbId === imdbId);
      if (entry === undefined) {
        return null;
      }
      return { ...entry, tags: [...entry.tags] };
    },
    async add(entry: Omit<WatchListEntry, "link">) {
      const link = links[entry.imdbId];
      if (link === undefined) {
        throw new Error(`no watch list link for ${entry.imdbId}`);
      }
      const saved = { ...entry, link };
      entries.push(saved);
      return saved;
    },
    async updateNotes(imdbId: string, notes: string) {
      const entry = entries.find((item) => item.imdbId === imdbId);
      if (entry === undefined) {
        throw new Error(`no watch list entry ${imdbId}`);
      }
      entry.notes = notes;
    },
  };
}

function imdb(titles: Readonly<Record<string, ImdbTitle>>) {
  return {
    async title(id: string) {
      const found = titles[id];
      if (found === undefined) {
        throw new Error(`IMDb has no title ${id}`);
      }
      return found;
    },
  };
}

type NoteCorrection = {
  oldText: string;
  newText: string;
  watchListUrl: string;
};

function reviewPage() {
  const corrections: Array<NoteCorrection> = [];
  return {
    corrections,
    async append(correction: NoteCorrection) {
      corrections.push(correction);
    },
  };
}

function processor(
  titles: Readonly<Record<string, ImdbTitle>>,
  links: Readonly<Record<string, string>>,
  queue = memoryQueue(),
) {
  const list = watchList(links);
  const review = reviewPage();
  const app = createApp({
    queue,
    secret,
    imdb: imdb(titles),
    watchList: list,
    reviewPage: review,
  });
  return { app, list, review };
}

function basic(password: string) {
  return `Basic ${Buffer.from(`log:${password}`).toString("base64")}`;
}

function postEnqueue(app: ReturnType<typeof createApp>, body: unknown) {
  return app.request("/enqueue", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function postSweep(app: ReturnType<typeof createApp>) {
  return app.request("/sweep", {
    method: "POST",
    headers: { authorization: `Bearer ${secret}` },
  });
}

function readLog(app: ReturnType<typeof createApp>, password = secret) {
  return app.request("/log", { headers: { authorization: basic(password) } });
}

function section(html: string, start: string, end?: string) {
  const from = html.indexOf(start);
  expect(from).toBeGreaterThan(-1);
  const to = end === undefined ? html.length : html.indexOf(end, from + start.length);
  return html.slice(from, to === -1 ? html.length : to);
}

const shawshank: ImdbTitle = {
  id: "tt0111161",
  title: "The Shawshank Redemption",
  rating: 9.3,
  genres: ["Drama", "Crime"],
  titleType: "movie",
  year: 1994,
  endYear: null,
  countries: ["US"],
  seasons: 2,
  episodes: 20,
};

it("adds The Shawshank Redemption to the watch list when its IMDb id is absent", async () => {
  const { app, list } = processor({ tt0111161: shawshank }, { tt0111161: shawshankLink });

  const response = await postEnqueue(app, {
    url: shawshankUrl,
    secret,
  } satisfies EnqueueRequest);

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ accepted: true });

  const sweep = await postSweep(app);
  expect(sweep.status).toBe(200);

  expect(list.entries).toEqual([
    {
      imdbId: "tt0111161",
      title: "The Shawshank Redemption",
      rating: 9.3,
      tags: ["Drama", "Crime", "Movie"],
      notes: "1994",
      body: shawshankUrl,
      link: shawshankLink,
    },
  ]);

  const html = await (await readLog(app)).text();
  const waiting = section(html, "Still waiting", "Audit log");
  const audit = section(html, "Audit log");
  expect(waiting).not.toContain(shawshankUrl);
  expect(audit).toContain("Added");
  expect(audit).toContain(`href="${shawshankLink}"`);
});

const dayAfterUrl = "https://www.imdb.com/title/tt0085404/";
const dayAfterLink = "https://www.notion.so/the-day-after";
const dayAfter: ImdbTitle = {
  id: "tt0085404",
  title: "The Day After",
  rating: 7,
  genres: ["Drama", "Sci-Fi"],
  titleType: "tvMovie",
  year: 1983,
  endYear: null,
  countries: ["US"],
  seasons: 4,
  episodes: 12,
};

it("adds a television movie without a season or episode count", async () => {
  const { app, list } = processor({ tt0085404: dayAfter }, { tt0085404: dayAfterLink });

  expect(
    (await postEnqueue(app, { url: dayAfterUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([
    {
      imdbId: "tt0085404",
      title: "The Day After",
      rating: 7,
      tags: ["Drama", "Sci-Fi", "Movie"],
      notes: "1983",
      body: dayAfterUrl,
      link: dayAfterLink,
    },
  ]);
});

const thronesUrl = "https://www.imdb.com/title/tt0944947/";
const thronesLink = "https://www.notion.so/game-of-thrones";
const thrones: ImdbTitle = {
  id: "tt0944947",
  title: "Game of Thrones",
  rating: 9.2,
  genres: ["Drama", "Fantasy"],
  titleType: "tvSeries",
  year: 2011,
  endYear: 2019,
  countries: ["US", "GB"],
  seasons: 8,
  episodes: 74,
};

it("adds a finished series with the year range and counts in Notes", async () => {
  const { app, list } = processor({ tt0944947: thrones }, { tt0944947: thronesLink });

  expect(
    (await postEnqueue(app, { url: thronesUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([
    {
      imdbId: "tt0944947",
      title: "Game of Thrones",
      rating: 9.2,
      tags: ["Drama", "Fantasy", "Series"],
      notes: "2011–2019, 8 seasons, 74 episodes",
      body: thronesUrl,
      link: thronesLink,
    },
  ]);
});

const brothersUrl = "https://www.imdb.com/title/tt0185906/";
const brothersLink = "https://www.notion.so/band-of-brothers";
const brothers: ImdbTitle = {
  id: "tt0185906",
  title: "Band of Brothers",
  rating: 9.4,
  genres: ["Action", "Drama", "History", "War"],
  titleType: "tvMiniSeries",
  year: 2001,
  endYear: 2001,
  countries: ["GB", "US"],
  seasons: 1,
  episodes: 10,
};

it("adds a mini-series with a single year and the counts in Notes", async () => {
  const { app, list } = processor({ tt0185906: brothers }, { tt0185906: brothersLink });

  expect(
    (await postEnqueue(app, { url: brothersUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([
    {
      imdbId: "tt0185906",
      title: "Band of Brothers",
      rating: 9.4,
      tags: ["Action", "Drama", "History", "War", "Series"],
      notes: "2001, 1 season, 10 episodes",
      body: brothersUrl,
      link: brothersLink,
    },
  ]);
});

const fourHandsUrl = "https://www.imdb.com/title/tt39368345/";
const fourHandsLink = "https://www.notion.so/four-hands";
const fourHands: ImdbTitle = {
  id: "tt39368345",
  title: "Four Hands, Two Sonatas",
  rating: 7.8,
  genres: ["Drama", "Music", "Romance"],
  titleType: "tvSeries",
  year: 2026,
  endYear: null,
  countries: ["KR"],
  seasons: 1,
  episodes: 8,
};

it("adds an ongoing Korean series with an open year, Series, and Korean tags", async () => {
  const { app, list } = processor({ tt39368345: fourHands }, { tt39368345: fourHandsLink });

  expect(
    (await postEnqueue(app, { url: fourHandsUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([
    {
      imdbId: "tt39368345",
      title: "Four Hands, Two Sonatas",
      rating: 7.8,
      tags: ["Drama", "Music", "Romance", "Series", "Korean"],
      notes: "2026–, 1 season, 8 episodes",
      body: fourHandsUrl,
      link: fourHandsLink,
    },
  ]);
});

it("processes queued works one at a time", async () => {
  const godfatherUrl = "https://www.imdb.com/title/tt0068646/";
  const godfatherLink = "https://www.notion.so/godfather";
  const godfather: ImdbTitle = {
    id: "tt0068646",
    title: "The Godfather",
    rating: 9.2,
    genres: ["Crime", "Drama"],
    titleType: "movie",
    year: 1972,
    endYear: null,
    countries: ["US"],
    seasons: null,
    episodes: null,
  };
  const titles: Record<string, ImdbTitle> = {
    tt0068646: godfather,
    tt0111161: shawshank,
  };
  let active = 0;
  let maxActive = 0;
  const list = watchList({
    tt0068646: godfatherLink,
    tt0111161: shawshankLink,
  });
  const app = createApp({
    queue: memoryQueue(),
    secret,
    imdb: {
      async title(id: string) {
        active += 1;
        maxActive = Math.max(maxActive, active);
        await new Promise((resolve) => {
          setTimeout(resolve, 20);
        });
        active -= 1;
        const found = titles[id];
        if (found === undefined) {
          throw new Error(`IMDb has no title ${id}`);
        }
        return found;
      },
    },
    watchList: list,
    reviewPage: reviewPage(),
  });

  expect(
    (await postEnqueue(app, { url: godfatherUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect(
    (await postEnqueue(app, { url: shawshankUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(maxActive).toBe(1);
  expect(list.entries.map((entry) => entry.imdbId)).toEqual(["tt0068646", "tt0111161"]);

  const audit = section(await (await readLog(app)).text(), "Audit log");
  const newest = audit.indexOf(shawshankLink);
  const earlier = audit.indexOf(godfatherLink);
  expect(newest).toBeGreaterThan(-1);
  expect(earlier).toBeGreaterThan(newest);
});

it("does not add the same work twice when two processors run at once", async () => {
  const queue = memoryQueue();
  let releaseRead: (() => void) | undefined;
  const readHeld = new Promise<void>((resolve) => {
    releaseRead = resolve;
  });
  let reads = 0;
  const list = watchList({ tt0111161: shawshankLink });
  const watch = {
    entries: list.entries,
    async findByImdbId(imdbId: string) {
      reads += 1;
      if (reads === 1) {
        await readHeld;
      }
      return list.findByImdbId(imdbId);
    },
    add: list.add.bind(list),
    updateNotes: list.updateNotes.bind(list),
  };
  const shared = {
    queue,
    secret,
    imdb: imdb({ tt0111161: shawshank }),
    watchList: watch,
    reviewPage: reviewPage(),
  };
  const appA = createApp(shared);
  const appB = createApp(shared);

  expect(
    (await postEnqueue(appA, { url: shawshankUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  await vi.waitFor(() => {
    expect(reads).toBe(1);
  });

  const sweep = await postSweep(appB);
  expect(sweep.status).toBe(200);
  expect(list.entries).toHaveLength(0);

  if (releaseRead === undefined) {
    throw new Error("watch list read was not held");
  }
  releaseRead();
  await vi.waitFor(() => {
    expect(list.entries).toHaveLength(1);
  });
});

it("skips a duplicate whose note count is already right and leaves the entry unchanged", async () => {
  const kept: WatchListEntry = {
    imdbId: "tt0185906",
    title: "Band of Brothers",
    rating: 9.4,
    tags: ["War"],
    notes: "Easy company. 1 season, 10 episodes",
    body: brothersUrl,
    link: brothersLink,
  };
  const { app, list } = processor(
    {
      tt0185906: {
        ...brothers,
        title: "Brothers in Arms",
        rating: 8.1,
        genres: ["Drama"],
      },
    },
    { tt0185906: brothersLink },
  );
  list.entries.push(kept);

  expect(
    (await postEnqueue(app, { url: brothersUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([kept]);

  const html = await (await readLog(app)).text();
  const waiting = section(html, "Still waiting", "Audit log");
  const audit = section(html, "Audit log");
  expect(waiting).not.toContain(brothersUrl);
  expect(audit).toContain("Skipped");
  expect(audit).toContain(`href="${brothersLink}"`);
  expect(audit).toContain("Band of Brothers");
});

const oldThronesNotes =
  "Rewatching the later seasons. 6 seasons, 70 episodes. Stop before the finale.";
const newThronesNotes =
  "Rewatching the later seasons. 8 seasons, 74 episodes. Stop before the finale.";

it("replaces a wrong series count, keeps the rest of the note, and records the correction", async () => {
  const kept: WatchListEntry = {
    imdbId: "tt0944947",
    title: "Game of Thrones",
    rating: 9.2,
    tags: ["Drama", "Fantasy"],
    notes: oldThronesNotes,
    body: thronesUrl,
    link: thronesLink,
  };
  const { app, list, review } = processor(
    {
      tt0944947: {
        ...thrones,
        title: "A Song of Ice and Fire",
        rating: 1,
        genres: ["Comedy"],
      },
    },
    { tt0944947: thronesLink },
  );
  list.entries.push(kept);

  expect(
    (await postEnqueue(app, { url: thronesUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([{ ...kept, notes: newThronesNotes }]);
  expect(review.corrections).toEqual([
    {
      oldText: oldThronesNotes,
      newText: newThronesNotes,
      watchListUrl: thronesLink,
    },
  ]);

  const html = await (await readLog(app)).text();
  const waiting = section(html, "Still waiting", "Audit log");
  const audit = section(html, "Audit log");
  expect(waiting).not.toContain(thronesUrl);
  expect(audit).toContain("Note correction");
  expect(audit).toContain(`href="${thronesLink}"`);
  expect(audit).toContain("Game of Thrones");
  expect(audit).toContain(oldThronesNotes);
  expect(audit).toContain(newThronesNotes);
});

it("corrects a duplicate series whose note has no season and episode count, and the page leaves the queue", async () => {
  const oldNotes = "Loved the pilot.";
  const newNotes = "Loved the pilot. 1 season, 10 episodes";
  const kept: WatchListEntry = {
    imdbId: "tt0185906",
    title: "Band of Brothers",
    rating: 9.4,
    tags: ["War"],
    notes: oldNotes,
    body: brothersUrl,
    link: brothersLink,
  };
  const { app, list, review } = processor({ tt0185906: brothers }, { tt0185906: brothersLink });
  list.entries.push(kept);

  expect(
    (await postEnqueue(app, { url: brothersUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([{ ...kept, notes: newNotes }]);
  expect(review.corrections).toEqual([
    { oldText: oldNotes, newText: newNotes, watchListUrl: brothersLink },
  ]);

  const html = await (await readLog(app)).text();
  const waiting = section(html, "Still waiting", "Audit log");
  const audit = section(html, "Audit log");
  expect(waiting).not.toContain(brothersUrl);
  expect(audit).toContain("Note correction");
  expect(audit).toContain(`href="${brothersLink}"`);
  expect(audit).toContain(oldNotes);
  expect(audit).toContain(newNotes);
});

it("corrects a duplicate series whose note count cannot be read, and the page leaves the queue", async () => {
  const oldNotes = "about eight seasons";
  const newNotes = "about eight seasons 1 season, 10 episodes";
  const kept: WatchListEntry = {
    imdbId: "tt0185906",
    title: "Band of Brothers",
    rating: 9.4,
    tags: ["War"],
    notes: oldNotes,
    body: brothersUrl,
    link: brothersLink,
  };
  const { app, list, review } = processor({ tt0185906: brothers }, { tt0185906: brothersLink });
  list.entries.push(kept);

  expect(
    (await postEnqueue(app, { url: brothersUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([{ ...kept, notes: newNotes }]);
  expect(review.corrections).toEqual([
    { oldText: oldNotes, newText: newNotes, watchListUrl: brothersLink },
  ]);

  const html = await (await readLog(app)).text();
  expect(section(html, "Still waiting", "Audit log")).not.toContain(brothersUrl);
  expect(section(html, "Audit log")).toContain("Note correction");
});

it("skips a duplicate series when IMDb has no season or episode count, and the page leaves the queue", async () => {
  const notes = "Loved the pilot. 6 seasons, 70 episodes";
  const kept: WatchListEntry = {
    imdbId: "tt0185906",
    title: "Band of Brothers",
    rating: 9.4,
    tags: ["War"],
    notes,
    body: brothersUrl,
    link: brothersLink,
  };
  const { app, list, review } = processor(
    { tt0185906: { ...brothers, seasons: 1, episodes: null } },
    { tt0185906: brothersLink },
  );
  list.entries.push(kept);

  expect(
    (await postEnqueue(app, { url: brothersUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([kept]);
  expect(review.corrections).toEqual([]);

  const html = await (await readLog(app)).text();
  const waiting = section(html, "Still waiting", "Audit log");
  const audit = section(html, "Audit log");
  expect(waiting).not.toContain(brothersUrl);
  expect(audit).toContain("Skipped");
  expect(audit).toContain(`href="${brothersLink}"`);
  expect(audit).not.toContain("Note correction");
});

it("saves a corrected note before the review page records it", async () => {
  const kept: WatchListEntry = {
    imdbId: "tt0944947",
    title: "Game of Thrones",
    rating: 9.2,
    tags: ["Drama", "Fantasy"],
    notes: oldThronesNotes,
    body: thronesUrl,
    link: thronesLink,
  };
  const list = watchList({ tt0944947: thronesLink });
  list.entries.push(kept);
  const app = createApp({
    queue: memoryQueue(),
    secret,
    imdb: imdb({
      tt0944947: {
        ...thrones,
        title: "A Song of Ice and Fire",
        rating: 1,
        genres: ["Comedy"],
      },
    }),
    watchList: list,
    reviewPage: {
      async append() {
        throw new Error("review page is down");
      },
    },
  });

  expect(
    (await postEnqueue(app, { url: thronesUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([{ ...kept, notes: newThronesNotes }]);

  const html = await (await readLog(app)).text();
  const waiting = section(html, "Still waiting", "Audit log");
  const audit = section(html, "Audit log");
  expect(waiting).not.toContain(thronesUrl);
  expect(audit).toContain("Skipped");
  expect(audit).toContain(`href="${thronesLink}"`);
  expect(audit).not.toContain("Note correction");
});

it("removes a count sitting on a movie and keeps the rest of the note", async () => {
  const oldNotes = "Seen in the theater. 2 seasons, 20 episodes";
  const newNotes = "Seen in the theater.";
  const kept: WatchListEntry = {
    imdbId: "tt0111161",
    title: "The Shawshank Redemption",
    rating: 9.3,
    tags: ["Drama"],
    notes: oldNotes,
    body: shawshankUrl,
    link: shawshankLink,
  };
  const { app, list, review } = processor(
    {
      tt0111161: {
        ...shawshank,
        title: "Rita Hayworth and Shawshank Redemption",
        rating: 1,
        genres: ["Comedy"],
      },
    },
    { tt0111161: shawshankLink },
  );
  list.entries.push(kept);

  expect(
    (await postEnqueue(app, { url: shawshankUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([{ ...kept, notes: newNotes }]);
  expect(review.corrections).toEqual([
    { oldText: oldNotes, newText: newNotes, watchListUrl: shawshankLink },
  ]);

  const html = await (await readLog(app)).text();
  const waiting = section(html, "Still waiting", "Audit log");
  const audit = section(html, "Audit log");
  expect(waiting).not.toContain(shawshankUrl);
  expect(audit).toContain("Note correction");
  expect(audit).toContain(`href="${shawshankLink}"`);
  expect(audit).toContain("The Shawshank Redemption");
  expect(audit).toContain(oldNotes);
  expect(audit).toContain(newNotes);
});

it("finishes a retry after a create as a skip and does not add the work twice", async () => {
  const { app, list } = processor({ tt0111161: shawshank }, { tt0111161: shawshankLink });

  expect(
    (await postEnqueue(app, { url: shawshankUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);
  expect(list.entries).toHaveLength(1);

  expect(
    (await postEnqueue(app, { url: shawshankUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([
    {
      imdbId: "tt0111161",
      title: "The Shawshank Redemption",
      rating: 9.3,
      tags: ["Drama", "Crime", "Movie"],
      notes: "1994",
      body: shawshankUrl,
      link: shawshankLink,
    },
  ]);

  const html = await (await readLog(app)).text();
  const waiting = section(html, "Still waiting", "Audit log");
  const audit = section(html, "Audit log");
  expect(waiting).not.toContain(shawshankUrl);
  expect(audit.indexOf("Skipped")).toBeGreaterThan(-1);
  expect(audit.indexOf("Added")).toBeGreaterThan(audit.indexOf("Skipped"));
  expect(audit).toContain(`href="${shawshankLink}"`);
});

it("finishes a retry after a series create as a skip and does not add the work twice", async () => {
  const { app, list, review } = processor({ tt0944947: thrones }, { tt0944947: thronesLink });

  expect(
    (await postEnqueue(app, { url: thronesUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);
  expect(
    (await postEnqueue(app, { url: thronesUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([
    {
      imdbId: "tt0944947",
      title: "Game of Thrones",
      rating: 9.2,
      tags: ["Drama", "Fantasy", "Series"],
      notes: "2011–2019, 8 seasons, 74 episodes",
      body: thronesUrl,
      link: thronesLink,
    },
  ]);
  expect(review.corrections).toEqual([]);

  const audit = section(await (await readLog(app)).text(), "Audit log");
  expect(audit.indexOf("Skipped")).toBeGreaterThan(-1);
  expect(audit.indexOf("Added")).toBeGreaterThan(audit.indexOf("Skipped"));
  expect(audit).toContain(`href="${thronesLink}"`);
});

const ozymandiasUrl = "https://www.imdb.com/title/tt2301451/";
const charlieBrownUrl = "https://www.imdb.com/title/tt0059026/";
const piperUrl = "https://www.imdb.com/title/tt5164438/";
const lemonadeUrl = "https://www.imdb.com/title/tt5666312/";

const ozymandias: ImdbTitle = {
  id: "tt2301451",
  title: "Ozymandias",
  rating: 10,
  genres: ["Crime", "Drama", "Thriller"],
  titleType: "tvEpisode",
  year: null,
  endYear: null,
  countries: [],
  seasons: null,
  episodes: null,
};

const charlieBrown: ImdbTitle = {
  id: "tt0059026",
  title: "A Charlie Brown Christmas",
  rating: 8.3,
  genres: ["Animation", "Comedy", "Family"],
  titleType: "tvSpecial",
  year: null,
  endYear: null,
  countries: [],
  seasons: null,
  episodes: null,
};

const piper: ImdbTitle = {
  id: "tt5164438",
  title: "Piper",
  rating: 8.3,
  genres: ["Animation", "Short", "Family"],
  titleType: "short",
  year: null,
  endYear: null,
  countries: [],
  seasons: null,
  episodes: null,
};

const lemonade: ImdbTitle = {
  id: "tt5666312",
  title: "Lemonade",
  rating: 7.8,
  genres: ["Music"],
  titleType: "video",
  year: null,
  endYear: null,
  countries: [],
  seasons: null,
  episodes: null,
};

it("records an episode, a special, a short, or a video as not a work and creates no watch list entry", async () => {
  const pages = [
    { url: ozymandiasUrl, title: ozymandias },
    { url: charlieBrownUrl, title: charlieBrown },
    { url: piperUrl, title: piper },
    { url: lemonadeUrl, title: lemonade },
  ];
  const titles = Object.fromEntries(pages.map((page) => [page.title.id, page.title]));
  const { app, list } = processor(titles, {});

  for (const page of pages) {
    expect(
      (await postEnqueue(app, { url: page.url, secret } satisfies EnqueueRequest)).status,
    ).toBe(200);
  }
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([]);

  const html = await (await readLog(app)).text();
  const waiting = section(html, "Still waiting", "Audit log");
  const audit = section(html, "Audit log");
  for (const page of pages) {
    expect(waiting).not.toContain(page.url);
    expect(audit).toContain(`Not a work ${page.title.id}`);
  }
  expect(audit).not.toContain("href=");
  expect(audit.match(/Not a work/g)).toHaveLength(4);

  const newest = audit.indexOf(lemonade.id);
  const earlier = audit.indexOf(ozymandias.id);
  expect(newest).toBeGreaterThan(-1);
  expect(earlier).toBeGreaterThan(newest);
});

it("finishes processing that started when the page was accepted, after the response", async () => {
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const background: Array<Promise<unknown>> = [];
  const list = watchList({ tt0111161: shawshankLink });
  const app = createApp({
    queue: memoryQueue(),
    secret,
    imdb: {
      async title(id: string) {
        await gate;
        if (id !== shawshank.id) {
          throw new Error(`IMDb has no title ${id}`);
        }
        return shawshank;
      },
    },
    watchList: list,
    reviewPage: reviewPage(),
    waitUntil(task) {
      background.push(task);
    },
  });

  const response = await postEnqueue(app, {
    url: shawshankUrl,
    secret,
  } satisfies EnqueueRequest);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ accepted: true });
  expect(list.entries).toEqual([]);
  expect(section(await (await readLog(app)).text(), "Still waiting", "Audit log")).toContain(
    shawshankUrl,
  );

  if (release === undefined) {
    throw new Error("IMDb read was not held");
  }
  release();
  await Promise.all(background);

  expect(list.entries).toHaveLength(1);
  const html = await (await readLog(app)).text();
  expect(section(html, "Still waiting", "Audit log")).not.toContain(shawshankUrl);
  expect(section(html, "Audit log")).toContain("Added");
  expect(section(html, "Audit log")).toContain(`href="${shawshankLink}"`);
});

it("leaves the page queued when the IMDb read fails, then adds it on a later sweep", async () => {
  let readable = false;
  const list = watchList({ tt0111161: shawshankLink });
  const app = createApp({
    queue: memoryQueue(),
    secret,
    imdb: {
      async title(id: string) {
        if (!readable) {
          throw new Error("IMDb read failed");
        }
        if (id !== shawshank.id) {
          throw new Error(`IMDb has no title ${id}`);
        }
        return shawshank;
      },
    },
    watchList: list,
    reviewPage: reviewPage(),
  });

  expect(
    (await postEnqueue(app, { url: shawshankUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries).toEqual([]);
  let html = await (await readLog(app)).text();
  expect(section(html, "Still waiting", "Audit log")).toContain(shawshankUrl);
  const failedAudit = section(html, "Audit log");
  expect(failedAudit).not.toContain("Added");
  expect(failedAudit).not.toContain("Not a work");
  expect(failedAudit).not.toContain(shawshankLink);

  readable = true;
  expect((await postSweep(app)).status).toBe(200);

  expect(list.entries.map((entry) => entry.imdbId)).toEqual(["tt0111161"]);
  html = await (await readLog(app)).text();
  expect(section(html, "Still waiting", "Audit log")).not.toContain(shawshankUrl);
  expect(section(html, "Audit log")).toContain(`href="${shawshankLink}"`);
});

it("leaves the page queued when the watch list write fails, then adds it on a later sweep", async () => {
  let writable = false;
  const entries: Array<WatchListEntry> = [];
  const app = createApp({
    queue: memoryQueue(),
    secret,
    imdb: imdb({ tt0111161: shawshank }),
    watchList: {
      async findByImdbId(imdbId: string) {
        return entries.find((entry) => entry.imdbId === imdbId) ?? null;
      },
      async add(entry: Omit<WatchListEntry, "link">) {
        if (!writable) {
          throw new Error("Notion write failed");
        }
        const saved = { ...entry, link: shawshankLink };
        entries.push(saved);
        return saved;
      },
      async updateNotes() {
        throw new Error("notes were updated");
      },
    },
    reviewPage: reviewPage(),
  });

  expect(
    (await postEnqueue(app, { url: shawshankUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);

  expect(entries).toEqual([]);
  let html = await (await readLog(app)).text();
  expect(section(html, "Still waiting", "Audit log")).toContain(shawshankUrl);
  const failedAudit = section(html, "Audit log");
  expect(failedAudit).not.toContain("Added");
  expect(failedAudit).not.toContain("Not a work");
  expect(failedAudit).not.toContain(shawshankLink);

  writable = true;
  expect((await postSweep(app)).status).toBe(200);

  expect(entries.map((entry) => entry.imdbId)).toEqual(["tt0111161"]);
  html = await (await readLog(app)).text();
  expect(section(html, "Still waiting", "Audit log")).not.toContain(shawshankUrl);
  expect(section(html, "Audit log")).toContain(`href="${shawshankLink}"`);
});

it("runs the sweep when the hosted daily cron calls GET /sweep", async () => {
  let readable = false;
  const list = watchList({});
  const app = createApp({
    queue: memoryQueue(),
    secret,
    imdb: {
      async title(id: string) {
        if (!readable) {
          throw new Error("IMDb read failed");
        }
        if (id !== ozymandias.id) {
          throw new Error(`IMDb has no title ${id}`);
        }
        return ozymandias;
      },
    },
    watchList: list,
    reviewPage: reviewPage(),
  });

  expect(
    (await postEnqueue(app, { url: ozymandiasUrl, secret } satisfies EnqueueRequest)).status,
  ).toBe(200);
  expect((await postSweep(app)).status).toBe(200);
  expect(section(await (await readLog(app)).text(), "Still waiting", "Audit log")).toContain(
    ozymandiasUrl,
  );

  readable = true;
  const sweep = await app.request("/sweep", {
    method: "GET",
    headers: { authorization: `Bearer ${secret}` },
  });
  expect(sweep.status).toBe(200);
  expect(list.entries).toEqual([]);

  const html = await (await readLog(app)).text();
  expect(section(html, "Still waiting", "Audit log")).not.toContain(ozymandiasUrl);
  expect(section(html, "Audit log")).toContain("Not a work tt2301451");
  expect(section(html, "Audit log")).not.toContain("href=");
});

const hostedCron = z.object({
  path: z.string(),
  schedule: z.string(),
});

it("schedules the sweep once a day on the hosted processor", () => {
  const config = z
    .object({ crons: z.array(hostedCron) })
    .parse(JSON.parse(readFileSync(join(import.meta.dirname, "../vercel.json"), "utf8")));

  expect(config.crons).toEqual([{ path: "/sweep", schedule: "0 8 * * *" }]);
});

it("rejects a sweep without the shared secret", async () => {
  const { app, list } = processor({ tt0111161: shawshank }, { tt0111161: shawshankLink });

  const missing = await app.request("/sweep", { method: "POST" });
  expect(missing.status).toBe(401);

  const wrong = await app.request("/sweep", {
    method: "POST",
    headers: { authorization: "Bearer wrong-secret" },
  });
  expect(wrong.status).toBe(401);

  const cronMissing = await app.request("/sweep", { method: "GET" });
  expect(cronMissing.status).toBe(401);

  const cronWrong = await app.request("/sweep", {
    method: "GET",
    headers: { authorization: "Bearer wrong-secret" },
  });
  expect(cronWrong.status).toBe(401);
  expect(list.entries).toEqual([]);
});
