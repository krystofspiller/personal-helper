export type QueueItem = {
  id: number;
  url: string;
};

export type AuditAdd = {
  imdbId: string;
  title: string;
  watchListUrl: string;
};

export type Queue = {
  add(url: string): Promise<void>;
  waiting(): Promise<ReadonlyArray<string>>;
  pending(): Promise<ReadonlyArray<QueueItem>>;
  remove(id: number): Promise<void>;
  recordAdd(entry: AuditAdd): Promise<void>;
  /** Newest add first. */
  auditLog(): Promise<ReadonlyArray<AuditAdd>>;
};
