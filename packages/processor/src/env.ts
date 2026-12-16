import { z } from "zod";

const runtimeEnv = z.object({
  DATABASE_URL: z.string().min(1),
  SHARED_SECRET: z.string().min(1),
  NOTION_TOKEN: z.string().min(1),
  NOTION_WATCH_LIST_DATABASE_ID: z.string().min(1),
  NOTION_REVIEW_PAGE_ID: z.string().min(1),
});

export const env = runtimeEnv.parse({
  DATABASE_URL: process.env["DATABASE_URL"],
  SHARED_SECRET: process.env["SHARED_SECRET"],
  NOTION_TOKEN: process.env["NOTION_TOKEN"],
  NOTION_WATCH_LIST_DATABASE_ID: process.env["NOTION_WATCH_LIST_DATABASE_ID"],
  NOTION_REVIEW_PAGE_ID: process.env["NOTION_REVIEW_PAGE_ID"],
});
