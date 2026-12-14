export const enqueuePath: "/enqueue";
export const logPath: "/log";

export type EnqueueRequest = {
  url: string;
  secret: string;
};

export type EnqueueResponse = {
  accepted: boolean;
};
