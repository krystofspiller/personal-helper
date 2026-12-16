import { Client, neon } from "@neondatabase/serverless";
import { asc, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import type { AuditAdd, AuditEntry, AuditNoteCorrection, AuditNotAWork, Queue } from "./queue";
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
          identity text NOT NULL,
          title text,
          link text,
          old_text text,
          new_text text,
          recorded_at timestamptz NOT NULL DEFAULT now()
        )`,
      ])
        .then(() =>
          Promise.all([
            query`ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS old_text text`,
            query`ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS new_text text`,
            query`DO $$
              BEGIN
                IF EXISTS (
                  SELECT 1
                  FROM information_schema.columns
                  WHERE table_schema = 'public'
                    AND table_name = 'audit_log'
                    AND column_name = 'imdb_id'
                ) THEN
                  ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS "identity" text;
                  ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS link text;
                  ALTER TABLE audit_log ALTER COLUMN title DROP NOT NULL;
                  ALTER TABLE audit_log ALTER COLUMN watch_list_url DROP NOT NULL;
                  UPDATE audit_log SET "identity" = imdb_id WHERE "identity" IS NULL;
                  UPDATE audit_log SET link = NULLIF(watch_list_url, '') WHERE link IS NULL;
                  UPDATE audit_log SET title = NULL WHERE title = '';
                  ALTER TABLE audit_log ALTER COLUMN "identity" SET NOT NULL;
                  ALTER TABLE audit_log DROP COLUMN imdb_id;
                  ALTER TABLE audit_log DROP COLUMN watch_list_url;
                END IF;
              END $$`,
          ]),
        )
        .then(() => undefined)
        .catch((error: unknown) => {
          ready = undefined;
          throw error;
        });
    }
    return ready;
  }

  async function record(
    outcome: AuditEntry["outcome"],
    entry: AuditAdd & { oldText?: string; newText?: string },
  ) {
    await ensureTables();
    await client()
      .database.insert(auditEntries)
      .values({
        outcome,
        identity: entry.imdbId,
        title: entry.title,
        link: entry.watchListUrl,
        oldText: entry.oldText ?? null,
        newText: entry.newText ?? null,
      });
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
    async recordAdd(entry) {
      await record("add", entry);
    },
    async recordSkip(entry) {
      await record("skip", entry);
    },
    async recordNoteCorrection(entry: AuditNoteCorrection) {
      await record("note-correction", entry);
    },
    async recordNotAWork(entry: AuditNotAWork) {
      await ensureTables();
      await client().database.insert(auditEntries).values({
        outcome: "not-a-work",
        identity: entry.imdbId,
        title: null,
        link: null,
      });
    },
    async tryExclusive(work) {
      const session = new Client(databaseUrl);
      await session.connect();
      try {
        const result = await session.query<{ locked: boolean }>(
          "SELECT pg_try_advisory_lock(hashtext('personal-helper-queue')) AS locked",
        );
        if (result.rows[0]?.locked !== true) {
          return false;
        }
        await work();
        return true;
      } finally {
        // Closing the session releases the advisory lock, including if this run is killed.
        await session.end();
      }
    },
    async auditLog() {
      await ensureTables();
      const rows = await client()
        .database.select({
          outcome: auditEntries.outcome,
          identity: auditEntries.identity,
          title: auditEntries.title,
          link: auditEntries.link,
          oldText: auditEntries.oldText,
          newText: auditEntries.newText,
        })
        .from(auditEntries)
        .orderBy(desc(auditEntries.id));
      return rows.map((row) => toAuditEntry(row));
    },
  };
}

function toAuditEntry(row: {
  outcome: string;
  identity: string;
  title: string | null;
  link: string | null;
  oldText: string | null;
  newText: string | null;
}): AuditEntry {
  if (row.outcome === "note-correction") {
    if (row.oldText === null || row.newText === null) {
      throw new Error("Note correction is missing its text");
    }
    return {
      outcome: "note-correction",
      imdbId: row.identity,
      title: linkedTitle(row),
      watchListUrl: linkedUrl(row),
      oldText: row.oldText,
      newText: row.newText,
    };
  }
  if (row.outcome === "not-a-work") {
    return { outcome: "not-a-work", imdbId: row.identity };
  }
  if (row.outcome === "add" || row.outcome === "skip") {
    return {
      outcome: row.outcome,
      imdbId: row.identity,
      title: linkedTitle(row),
      watchListUrl: linkedUrl(row),
    };
  }
  throw new Error(`Unknown audit outcome ${row.outcome}`);
}

function linkedTitle(row: { title: string | null }) {
  if (row.title === null || row.title.length === 0) {
    throw new Error("Audit entry is missing its title");
  }
  return row.title;
}

function linkedUrl(row: { link: string | null }) {
  if (row.link === null || row.link.length === 0) {
    throw new Error("Audit entry is missing its link");
  }
  return row.link;
}
