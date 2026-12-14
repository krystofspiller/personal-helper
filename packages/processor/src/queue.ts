export type Queue = {
  add(url: string): Promise<void>;
  waiting(): Promise<readonly string[]>;
};
