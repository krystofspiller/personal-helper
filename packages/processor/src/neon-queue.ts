import { neon } from "@neondatabase/serverless";
import { asc, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import type { AuditAdd, AuditEntry, AuditNotAWork, Queue } from "./queue";
import { auditEntries, queueItems } from "./schema";

export function neonQueue(databaseUrl: string): Queue {
  let sql: ReturnType<typeof neon> | undefined;
  let database: ReturnType<typeof drizzle> | undefined;
  let ready: Promise<void> | undefined;

  function client() {
    if (!sql || !database) {
      sql = neon(databaseUrl);
      database = drizzle(sql);
    }
    return { sql, database };
  }

  function ensureTables() {
    if (!ready) {
      const { sql: query } = client();
      ready = Promise.all([
        query`CREATE TABLE IF NOT EXISTS queue_items (
          id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          url text NOT NULL,
          enqueued_at timestamptz NOT NULL DEFAULT now()
        )`,
        query`CREATE TABLE IF NOT EXISTS audit_log (
          id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          outcome text NOT NULL,
          imdb_id text NOT NULL,
          title text NOT NULL,
          watch_list_url text NOT NULL,
          recorded_at timestamptz NOT NULL DEFAULT now()
        )`,
      ])
        .then(() => undefined)
        .catch((error: unknown) => {
          ready = undefined;
          throw error;
        });
    }
    return ready;
  }

  return {
    async add(url) {
      await ensureTables();
      await client().database.insert(queueItems).values({ url });
    },
    async waiting() {
      await ensureTables();
      const rows = await client()
        .database.select({ url: queueItems.url })
        .from(queueItems)
        .orderBy(asc(queueItems.id));
      return rows.map((row) => row.url);
    },
    async pending() {
      await ensureTables();
      return client()
        .database.select({ id: queueItems.id, url: queueItems.url })
        .from(queueItems)
        .orderBy(asc(queueItems.id));
    },
    async remove(id) {
      await ensureTables();
      await client().database.delete(queueItems).where(eq(queueItems.id, id));
    },
    async recordAdd(entry: AuditAdd) {
      await ensureTables();
      await client().database.insert(auditEntries).values({
        outcome: "add",
        imdbId: entry.imdbId,
        title: entry.title,
        watchListUrl: entry.watchListUrl,
      });
    },
    async recordNotAWork(entry: AuditNotAWork) {
      await ensureTables();
      await client().database.insert(auditEntries).values({
        outcome: "not-a-work",
        imdbId: entry.imdbId,
        title: "",
        watchListUrl: "",
      });
    },
    async auditLog() {
      await ensureTables();
      const rows = await client()
        .database.select({
          outcome: auditEntries.outcome,
          imdbId: auditEntries.imdbId,
          title: auditEntries.title,
          watchListUrl: auditEntries.watchListUrl,
        })
        .from(auditEntries)
        .orderBy(desc(auditEntries.id));
      return rows.flatMap((row): Array<AuditEntry> => {
        if (row.outcome === "add") {
          return [
            {
              outcome: "add",
              imdbId: row.imdbId,
              title: row.title,
              watchListUrl: row.watchListUrl,
            },
          ];
        }
        if (row.outcome === "not-a-work") {
          return [{ outcome: "not-a-work", imdbId: row.imdbId }];
        }
        return [];
      });
    },
  };
}
