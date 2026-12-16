import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { isAbsolute, relative, resolve, sep } from "node:path";

export const extensionPublicKey =
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA2b6JH4Q4jmPdvjl1vfOekUH8NRz5EV/yStLTJNOUclz75tp83NsOCI0786vF6ZCVep2QjUq87RI2rubjeSi/Hj9xHTIzW6rUTHtgMEYu5exi7DEd7PD6uoK6Cl8KbQPI0qOJHrroA9Okm841ph4AlPkKfVfKgzBeCMuaw1MQaDxlwGNsbUZ6YsuHMPfyMVP/nS5Jejm/cLY8y6OpHAiXeT06FxAsIbL5AFqs/O03AxB7tC9dhofnlk2cE0Y/NXDQ8G5nd91CALHXm47VxaDPV8ijRamA8V+Kk35V3sMiA0CVsnAn9gKIGJ98PKqU65kW00RXRgigRNcpxhNgLIVE/wIDAQAB";

const updateManifestUrl =
  "https://raw.githubusercontent.com/krystofspiller/personal-helper/main/packages/extension/updates.xml";

const extensionIdPattern = /^[a-p]{32}$/;

const browsers = [
  {
    domain: "com.google.Chrome",
    identifier: "com.personal-helper.extension-allowlist.chrome",
    uuid: "14CC90F6-28A2-4A99-9095-A7BD88DBC863",
    displayName: "Personal helper (Chrome)",
  },
  {
    domain: "com.microsoft.Edge",
    identifier: "com.personal-helper.extension-allowlist.edge",
    uuid: "288CC9AE-441D-4E26-842C-D617E57EFAFB",
    displayName: "Personal helper (Edge)",
  },
  {
    domain: "com.brave.Browser",
    identifier: "com.personal-helper.extension-allowlist.brave",
    uuid: "2C8BD9F4-8452-4BFF-AA90-23AC316AE5B7",
    displayName: "Personal helper (Brave)",
  },
] as const;

export function extensionIdFromPublicKey(publicKeyBase64: string): string {
  const digest = createHash("sha256").update(Buffer.from(publicKeyBase64, "base64")).digest();
  let id = "";
  for (let index = 0; index < 16; index += 1) {
    const byte = digest[index];
    if (byte === undefined) {
      throw new Error("SHA-256 digest was shorter than 16 bytes.");
    }
    id += String.fromCharCode(97 + (byte >> 4), 97 + (byte & 0x0f));
  }
  return id;
}

export function distributionManifest(command: "serve" | "build"): {
  key: string;
  update_url?: string;
} {
  if (command === "build") {
    return { key: extensionPublicKey, update_url: updateManifestUrl };
  }
  return { key: extensionPublicKey };
}

export function crxCodebaseUrl(version: string): string {
  return `https://github.com/krystofspiller/personal-helper/releases/download/extension-v${version}/personal-helper.crx`;
}

export function updatesXml(input: { appId: string; version: string; codebase: string }): string {
  assertExtensionId(input.appId);
  return `<?xml version='1.0' encoding='UTF-8'?>
<gupdate xmlns='http://www.google.com/update2/response' protocol='2.0'>
  <app appid='${xmlAttr(input.appId)}'>
    <updatecheck codebase='${xmlAttr(input.codebase)}' version='${xmlAttr(input.version)}' />
  </app>
</gupdate>
`;
}

export function allowlistProfile(extensionId: string): string {
  assertExtensionId(extensionId);
  const payloads = browsers.map((browser) => browserPayload(browser, extensionId)).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
${payloads}
  </array>
  <key>PayloadDescription</key>
  <string>Allows Chrome, Edge, and Brave to install the personal-helper extension.</string>
  <key>PayloadDisplayName</key>
  <string>Personal helper extension</string>
  <key>PayloadIdentifier</key>
  <string>com.personal-helper.extension-allowlist</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadScope</key>
  <string>System</string>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>44E88E7A-1234-452C-AF06-C7E3612B39A2</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;
}

export function signingKeyStaysOffRepo(keyPath: string, repoRoot: string): boolean {
  const fromRoot = relative(resolve(repoRoot), resolve(keyPath));
  return fromRoot === ".." || fromRoot.startsWith(`..${sep}`) || isAbsolute(fromRoot);
}

function assertExtensionId(extensionId: string): void {
  if (!extensionIdPattern.test(extensionId)) {
    throw new Error("Extension id must be 32 characters from a to p.");
  }
}

function xmlAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("'", "&apos;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function browserPayload(browser: (typeof browsers)[number], extensionId: string): string {
  return `    <dict>
      <key>PayloadContent</key>
      <dict>
        <key>${browser.domain}</key>
        <dict>
          <key>Forced</key>
          <array>
            <dict>
              <key>mcx_preference_settings</key>
              <dict>
                <key>ExtensionInstallAllowlist</key>
                <array>
                  <string>${extensionId}</string>
                </array>
              </dict>
            </dict>
          </array>
        </dict>
      </dict>
      <key>PayloadDisplayName</key>
      <string>${browser.displayName}</string>
      <key>PayloadIdentifier</key>
      <string>${browser.identifier}</string>
      <key>PayloadType</key>
      <string>com.apple.ManagedClient.preferences</string>
      <key>PayloadUUID</key>
      <string>${browser.uuid}</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
    </dict>`;
}
