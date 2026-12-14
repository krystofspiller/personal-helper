export type Queue = {
  add(url: string): Promise<void>;
  waiting(): Promise<ReadonlyArray<string>>;
};
