import { enqueuePath } from "@personal-helper/shared";
import type { EnqueueRequest, EnqueueResponse } from "@personal-helper/shared";

export type EnqueueDecision =
  | { action: "stay" }
  | { action: "send"; endpoint: string; request: EnqueueRequest };

export function decideEnqueue(input: {
  processorUrl: unknown;
  sharedSecret: unknown;
  pageUrl: string;
}): EnqueueDecision {
  const endpoint = enqueueEndpoint(input.processorUrl);
  if (endpoint === null || !present(input.sharedSecret)) {
    return { action: "stay" };
  }
  return {
    action: "send",
    endpoint,
    request: { url: input.pageUrl, secret: input.sharedSecret.trim() },
  };
}

export function closeTabAfterEnqueue(body: unknown): boolean {
  return readEnqueueResponse(body)?.accepted === true;
}

export function processorOriginPattern(processorUrl: string): string | null {
  const url = httpUrl(processorUrl);
  if (url === null) {
    return null;
  }
  return `${url.origin}/*`;
}

function enqueueEndpoint(processorUrl: unknown): string | null {
  if (!present(processorUrl)) {
    return null;
  }
  if (httpUrl(processorUrl) === null) {
    return null;
  }
  return `${processorUrl.trim().replace(/\/+$/, "")}${enqueuePath}`;
}

function readEnqueueResponse(body: unknown): EnqueueResponse | null {
  if (typeof body !== "object" || body === null || !("accepted" in body)) {
    return null;
  }
  const accepted = body.accepted;
  if (typeof accepted !== "boolean") {
    return null;
  }
  return { accepted };
}

function present(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function httpUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}
