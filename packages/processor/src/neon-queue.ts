import { neon } from "@neondatabase/serverless";
import { asc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import type { Queue } from "./queue.js";
import { queueItems } from "./schema.js";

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

  function ensureTable() {
    if (!ready) {
      const { sql: query } = client();
      ready = query`CREATE TABLE IF NOT EXISTS queue_items (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        url text NOT NULL,
        enqueued_at timestamptz NOT NULL DEFAULT now()
      )`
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
      await ensureTable();
      await client().database.insert(queueItems).values({ url });
    },
    async waiting() {
      await ensureTable();
      const rows = await client()
        .database.select({ url: queueItems.url })
        .from(queueItems)
        .orderBy(asc(queueItems.id));
      return rows.map((row) => row.url);
    },
  };
}
