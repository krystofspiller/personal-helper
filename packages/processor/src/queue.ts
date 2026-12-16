export type QueueItem = {
  id: number;
  url: string;
};

export type AuditAdd = {
  imdbId: string;
  title: string;
  watchListUrl: string;
};

export type AuditNoteCorrection = AuditAdd & {
  oldText: string;
  newText: string;
};

export type AuditNotAWork = {
  imdbId: string;
};

export type AuditEntry =
  | (AuditAdd & { outcome: "add" | "skip" })
  | (AuditNoteCorrection & { outcome: "note-correction" })
  | (AuditNotAWork & { outcome: "not-a-work" });

export type Queue = {
  add(url: string): Promise<void>;
  waiting(): Promise<ReadonlyArray<string>>;
  pending(): Promise<ReadonlyArray<QueueItem>>;
  remove(id: number): Promise<void>;
  recordAdd(entry: AuditAdd): Promise<void>;
  recordSkip(entry: AuditAdd): Promise<void>;
  recordNoteCorrection(entry: AuditNoteCorrection): Promise<void>;
  recordNotAWork(entry: AuditNotAWork): Promise<void>;
  /** Newest outcome first. */
  auditLog(): Promise<ReadonlyArray<AuditEntry>>;
  /**
   * Runs queue processing only when no other run holds the lock.
   * Returns false when another run, including one in another isolate, already holds it.
   */
  tryExclusive(work: () => Promise<void>): Promise<boolean>;
};
