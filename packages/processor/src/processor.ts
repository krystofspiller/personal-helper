import { enqueuePath, logPath } from "@personal-helper/shared";
import type { EnqueueRequest, EnqueueResponse } from "@personal-helper/shared";
import { Hono } from "hono";
import type { Queue } from "./queue.js";

export function createApp(deps: { queue: Queue; secret: string }) {
  const app = new Hono();

  app.post(enqueuePath, async (c) => {
    const body = await c.req.json().catch(() => null);
    const request = readEnqueue(body);
    if (!request || !(await secretsMatch(request.secret, deps.secret))) {
      return c.json({ accepted: false } satisfies EnqueueResponse, 401);
    }
    if (!isImdbTitleUrl(request.url)) {
      return c.json({ accepted: false } satisfies EnqueueResponse, 400);
    }
    await deps.queue.add(request.url);
    return c.json({ accepted: true } satisfies EnqueueResponse);
  });

  app.get(logPath, async (c) => {
    const password = passwordFromBasic(c.req.header("authorization"));
    if (password === null || !(await secretsMatch(password, deps.secret))) {
      c.header("WWW-Authenticate", 'Basic realm="log"');
      return c.text("", 401);
    }
    const urls = await deps.queue.waiting();
    return c.html(logPage(urls));
  });

  return app;
}

function logPage(urls: readonly string[]) {
  const items = urls.map((url) => `<li>${escapeHtml(url)}</li>`).join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Log</title></head><body><h1>Still waiting</h1><ul>${items}</ul></body></html>`;
}

function isImdbTitleUrl(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (host !== "imdb.com" && !host.endsWith(".imdb.com")) return false;
  return /^\/title\/tt\d+(?:\/|$)/.test(url.pathname.toLowerCase());
}

function readEnqueue(body: unknown): EnqueueRequest | null {
  if (typeof body !== "object" || body === null) return null;
  if (!("url" in body) || !("secret" in body)) return null;
  const { url, secret } = body;
  if (typeof url !== "string" || typeof secret !== "string" || secret.length === 0) {
    return null;
  }
  return { url, secret };
}

function passwordFromBasic(header: string | undefined) {
  if (!header) return null;
  const separator = header.indexOf(" ");
  if (separator === -1) return null;
  const scheme = header.slice(0, separator);
  const encoded = header.slice(separator + 1);
  if (scheme !== "Basic" || encoded.length === 0) return null;
  let decoded: string;
  try {
    decoded = atob(encoded);
  } catch {
    return null;
  }
  const colon = decoded.indexOf(":");
  if (colon === -1) return null;
  return decoded.slice(colon + 1);
}

async function secretsMatch(given: string, expected: string) {
  if (expected.length === 0) return false;
  const encoder = new TextEncoder();
  const [givenDigest, expectedDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(given)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const givenBytes = new Uint8Array(givenDigest);
  const expectedBytes = new Uint8Array(expectedDigest);
  let mismatch = 0;
  for (let index = 0; index < givenBytes.length; index += 1) {
    mismatch |= givenBytes[index]! ^ expectedBytes[index]!;
  }
  return mismatch === 0;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
