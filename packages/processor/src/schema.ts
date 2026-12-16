import { bigint, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const queueItems = pgTable("queue_items", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  url: text("url").notNull(),
  enqueuedAt: timestamp("enqueued_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditEntries = pgTable("audit_log", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  outcome: text("outcome").notNull(),
  identity: text("identity").notNull(),
  title: text("title"),
  link: text("link"),
  oldText: text("old_text"),
  newText: text("new_text"),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
});
