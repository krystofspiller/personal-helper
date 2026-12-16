import { Buffer } from "node:buffer";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import config from "../wxt.config";
import {
  allowlistProfile,
  crxCodebaseUrl,
  distributionManifest,
  extensionIdFromPublicKey,
  extensionPublicKey,
  signingKeyStaysOffRepo,
  updatesXml,
} from "../src/distribution";

// SHA-256 of this SPKI, first 16 bytes, each nibble mapped to a–p.
// Computed with Python hashlib and checked with Node crypto.
const fixturePublicKey =
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAkwSiSGvOQphCsnvITNBFvfZSGnQDW/oFdjaZ1tQUhabSK5WcDhdvCc66wsqqok05S74af1C7OB9JTWLLvGedVFa+xD2IrbE/TJuLMF1XzHn2mKmY6LZFu2XVeknm5hZtnChKmnPp+wIKKevo7QV5gh8XlpAMCGEdS4HxY0dycv5o2GBQz/xYQQhpStA5erlEY8HQBYwEIAqyrxYsLTwE1D6kQNrNU3un2aSUKlBzDgZiod6EhRu8podJAnXG8yAF8ehc6NoIqNEUYbYgnvR6jrvrj/s8IBYzbDzZyubvWq3b7A7yrscnmTrca9H02RwMZ/yfl8jNvWwj7RbagZ1rGwIDAQAB";
const fixtureExtensionId = "jpfmgmcnhegfcplkieandobfankampjf";

// Same derivation for the committed public key.
const extensionId = "gldbgdnfgfcmgkdholgkbjegkmbcpoom";

const updateManifestUrl =
  "https://raw.githubusercontent.com/krystofspiller/personal-helper/main/packages/extension/updates.xml";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

it("derives the Chrome extension id from a public key", () => {
  expect(extensionIdFromPublicKey(fixturePublicKey)).toBe(fixtureExtensionId);
});

it("derives this extension's id from the committed public key", () => {
  expect(extensionIdFromPublicKey(extensionPublicKey)).toBe(extensionId);
});

it("leaves the update URL off the copy used while editing", () => {
  expect(distributionManifest("serve")).toEqual({ key: extensionPublicKey });
});

it("points a built extension at the update manifest", () => {
  expect(distributionManifest("build")).toEqual({
    key: extensionPublicKey,
    update_url: updateManifestUrl,
  });
});

it("omits the update URL from the wxt dev manifest", async () => {
  const manifest = await manifestFor("serve");
  expect(manifest).toMatchObject({ key: extensionPublicKey });
  expect(manifest).not.toHaveProperty("update_url");
});

it("sets the update URL on the wxt build manifest", async () => {
  const manifest = await manifestFor("build");
  expect(manifest).toMatchObject({
    key: extensionPublicKey,
    update_url: updateManifestUrl,
  });
});

it("declares host access so Put in queue can send without an extra allow prompt", async () => {
  const manifest = await manifestFor("build");
  expect(manifest).toMatchObject({
    host_permissions: ["http://*/*", "https://*/*"],
  });
  expect(manifest).not.toHaveProperty("optional_host_permissions");
});

it("names the GitHub release asset for a version", () => {
  expect(crxCodebaseUrl("0.0.0")).toBe(
    "https://github.com/krystofspiller/personal-helper/releases/download/extension-v0.0.0/personal-helper.crx",
  );
});

it("escapes the CRX URL in the update manifest", () => {
  expect(
    updatesXml({
      appId: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      version: "1.0.0",
      codebase: "https://example.com/a?b=1&c=2",
    }),
  ).toContain("codebase='https://example.com/a?b=1&amp;c=2'");
});

it("publishes an update manifest for this extension version", () => {
  const version = packageVersion();
  const codebase = `https://github.com/krystofspiller/personal-helper/releases/download/extension-v${version}/personal-helper.crx`;
  const xml = readFileSync(new URL("../updates.xml", import.meta.url), "utf8");
  expect(xml).toBe(
    updatesXml({
      appId: extensionId,
      version,
      codebase,
    }),
  );
  expect(xml).toContain("http://www.google.com/update2/response");
  expect(xml).toContain(`appid='${extensionId}'`);
  expect(xml).toContain(`version='${version}'`);
  expect(xml).toContain(`codebase='${codebase}'`);
});

it("allowlists only the given extension id", () => {
  const otherId = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
  const profile = allowlistProfile(otherId);
  expect(profile.match(new RegExp(`<string>${otherId}</string>`, "g"))?.length).toBe(3);
  expect(profile).not.toContain(extensionId);
  expect(profile).toContain("com.google.Chrome");
  expect(profile).toContain("com.microsoft.Edge");
  expect(profile).toContain("com.brave.Browser");
  expect(profile).toContain("ExtensionInstallAllowlist");
});

it("rejects an extension id Chrome would ignore", () => {
  expect(() => allowlistProfile("not-an-id")).toThrow(
    "Extension id must be 32 characters from a to p.",
  );
});

it("ships a macOS allowlist for this extension in Chrome, Edge, and Brave", () => {
  const profile = readFileSync(
    new URL("../macos/personal-helper-allowlist.mobileconfig", import.meta.url),
    "utf8",
  );
  expect(profile).toBe(allowlistProfile(extensionId));
  expect(profile.match(new RegExp(extensionId, "g"))?.length).toBe(3);
});

it("keeps a signing key outside the repo", () => {
  expect(
    signingKeyStaysOffRepo(
      "/Users/example/.config/personal-helper/extension-private.pem",
      "/Users/example/src/personal-helper",
    ),
  ).toBe(true);
});

it("rejects a signing key inside the repo", () => {
  expect(
    signingKeyStaysOffRepo(
      "/Users/example/src/personal-helper/extension-private.pem",
      "/Users/example/src/personal-helper",
    ),
  ).toBe(false);
});

it("rejects a signing key reached through a path inside the repo", () => {
  expect(
    signingKeyStaysOffRepo(
      "/Users/example/src/personal-helper/../personal-helper/extension-private.pem",
      "/Users/example/src/personal-helper",
    ),
  ).toBe(false);
});

it("accepts a signing key in a sibling directory", () => {
  expect(
    signingKeyStaysOffRepo(
      "/Users/example/src/personal-helper-issue-11/extension-private.pem",
      "/Users/example/src/personal-helper",
    ),
  ).toBe(true);
});

it("does not commit the CRX signing private key", () => {
  const listed = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: repoRoot, encoding: "utf8" },
  );
  const files = listed.split("\0").filter((file) => file !== "");
  const privateKey = Buffer.from(`-----BEGIN ${"PRIVATE KEY"}-----`);
  const rsaPrivateKey = Buffer.from(`-----BEGIN RSA ${"PRIVATE KEY"}-----`);
  for (const file of files) {
    expect(file.endsWith(".pem"), file).toBe(false);
    expect(file.endsWith(".crx"), file).toBe(false);
    const bytes = readFileSync(fileURLToPath(new URL(`../../../${file}`, import.meta.url)));
    expect(bytes.includes(privateKey), file).toBe(false);
    expect(bytes.includes(rsaPrivateKey), file).toBe(false);
  }
});

function packageVersion(): string {
  const parsed: unknown = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  if (typeof parsed !== "object" || parsed === null || !("version" in parsed)) {
    throw new Error("Extension package.json is missing a version.");
  }
  const version = parsed.version;
  if (typeof version !== "string") {
    throw new Error("Extension package.json version must be a string.");
  }
  return version;
}

async function manifestFor(command: "serve" | "build") {
  const manifest = config.manifest;
  if (typeof manifest !== "function") {
    throw new Error("The WXT manifest must be a function.");
  }
  return manifest({
    browser: "chrome",
    command,
    manifestVersion: 3,
    mode: command === "serve" ? "development" : "production",
  });
}
