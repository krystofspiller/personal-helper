export type QueueItem = {
  id: number;
  url: string;
};

export type AuditAdd = {
  imdbId: string;
  title: string;
  watchListUrl: string;
};

export type AuditNotAWork = {
  imdbId: string;
};

export type AuditEntry =
  | ({ outcome: "add" } & AuditAdd)
  | ({ outcome: "not-a-work" } & AuditNotAWork);

export type Queue = {
  add(url: string): Promise<void>;
  waiting(): Promise<ReadonlyArray<string>>;
  pending(): Promise<ReadonlyArray<QueueItem>>;
  remove(id: number): Promise<void>;
  recordAdd(entry: AuditAdd): Promise<void>;
  recordNotAWork(entry: AuditNotAWork): Promise<void>;
  /** Newest outcome first. */
  auditLog(): Promise<ReadonlyArray<AuditEntry>>;
};
