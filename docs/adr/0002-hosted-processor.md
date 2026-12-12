# Host the IMDb processor

The watch list stays in Notion, including a hidden IMDb id, because that list already exists and dedupe checks it. The queue and the audit log go in Neon Postgres, and a Vercel Hobby service does the processing, because the app will grow and the processor has to run when the laptop is off. The extension and the shortcut only enqueue.

## Considered Options

- A laptop processor and a Notion queue page, as in the initial architecture. Dropped because the queue stalled whenever the laptop was off, and Notion is a weak store for later features.
- Turso as the database. Dropped because the service is on Vercel and Neon is the Postgres attached to that project. Turso is the simpler engine, and a second vendor.

## Consequences

Hobby cron runs at most once a day, so the enqueue request starts processing and the cron only sweeps what is left. Hobby is personal and non-commercial, and content on that plan may be used for model training. The watch list is not copied into Neon.
