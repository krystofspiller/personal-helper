import { waitUntil } from "@vercel/functions";
import type { Hono } from "hono";
import { env } from "./env";
import { imdbGraphql } from "./imdb";
import { neonQueue } from "./neon-queue";
import { createApp } from "./processor";
import { notionReviewPage } from "./review-page";
import { notionWatchList } from "./watch-list";

const app: Hono = createApp({
  queue: neonQueue(env.DATABASE_URL),
  secret: env.SHARED_SECRET,
  imdb: imdbGraphql(),
  watchList: notionWatchList(env.NOTION_TOKEN, env.NOTION_WATCH_LIST_DATABASE_ID),
  reviewPage: notionReviewPage(env.NOTION_TOKEN, env.NOTION_REVIEW_PAGE_ID),
  waitUntil,
});

export default app;
