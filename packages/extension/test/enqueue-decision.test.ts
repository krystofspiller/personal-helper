import type { EnqueueRequest } from "@personal-helper/shared";
import { expect, it } from "vitest";
import {
  closeTabAfterEnqueue,
  decideEnqueue,
  processorOriginPattern,
} from "../src/enqueue-decision";

const pageUrl = "https://www.imdb.com/title/tt0111161/";
const secret = "shared-secret";

it("sends the page URL and shared secret to the processor enqueue route", () => {
  expect(
    decideEnqueue({
      processorUrl: "https://processor.example/",
      sharedSecret: secret,
      pageUrl,
    }),
  ).toEqual({
    action: "send",
    endpoint: "https://processor.example/enqueue",
    request: { url: pageUrl, secret } satisfies EnqueueRequest,
  });
});

it("keeps a base path when building the enqueue route", () => {
  expect(
    decideEnqueue({
      processorUrl: "https://processor.example/personal-helper",
      sharedSecret: secret,
      pageUrl,
    }),
  ).toEqual({
    action: "send",
    endpoint: "https://processor.example/personal-helper/enqueue",
    request: { url: pageUrl, secret } satisfies EnqueueRequest,
  });
});

it("stays on the page when the shared secret is missing", () => {
  expect(
    decideEnqueue({
      processorUrl: "https://processor.example",
      sharedSecret: undefined,
      pageUrl,
    }),
  ).toEqual({ action: "stay" });
});

it("stays on the page when the processor URL is missing", () => {
  expect(
    decideEnqueue({
      processorUrl: undefined,
      sharedSecret: secret,
      pageUrl,
    }),
  ).toEqual({ action: "stay" });
});

it("stays on the page when the processor URL is not an http address", () => {
  expect(
    decideEnqueue({
      processorUrl: "ftp://files.example/processor",
      sharedSecret: secret,
      pageUrl,
    }),
  ).toEqual({ action: "stay" });
});

it("closes the tab when the processor accepts the URL", () => {
  expect(closeTabAfterEnqueue({ accepted: true })).toBe(true);
});

it("stays on the page when the processor rejects the URL", () => {
  expect(closeTabAfterEnqueue({ accepted: false })).toBe(false);
});

it("stays on the page when the processor cannot be reached", () => {
  expect(closeTabAfterEnqueue(null)).toBe(false);
});

it("stays on the page when the response is not the enqueue contract", () => {
  expect(closeTabAfterEnqueue({ accepted: "true" })).toBe(false);
});

it("uses the processor origin when asking Chrome for permission", () => {
  expect(processorOriginPattern("https://processor.example/personal-helper/")).toBe(
    "https://processor.example/*",
  );
});

it("withholds a permission pattern for an address Chrome cannot call", () => {
  expect(processorOriginPattern("notaurl")).toBe(null);
});
