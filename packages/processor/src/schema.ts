import { bigint, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const queueItems = pgTable("queue_items", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  url: text("url").notNull(),
  enqueuedAt: timestamp("enqueued_at", { withTimezone: true }).notNull().defaultNow(),
});
