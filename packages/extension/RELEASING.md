# Release the extension

The installed copy is a CRX. Chrome, Edge, and Brave on macOS install it after `macos/personal-helper-allowlist.mobileconfig` is installed. That profile allowlists one extension id, `gldbgdnfgfcmgkdholgkbjegkmbcpoom`. A profile for a different id does not cover this extension.

`wxt dev` omits `update_url`, so the copy used while editing stays on its local folder. `wxt build` sets `update_url` to the `updates.xml` file on the `main` branch:

`https://raw.githubusercontent.com/krystofspiller/personal-helper/main/packages/extension/updates.xml`

Chrome reads that file, and when its `version` is newer than the installed CRX it downloads the `codebase` CRX. The CRX has to be signed with the same private key as the copy already installed.

## Signing key

The private key is not in this repo, and CI does not have it. On the machine where this extension id was created, the key file is:

`~/.config/personal-helper/extension-private.pem`

Keep that file mode `600`, and keep a backup somewhere that is not this repository. `*.pem` is gitignored. `pnpm --filter @personal-helper/extension pack:crx` refuses a key whose path is inside the repo, and it refuses a key that does not match the public key in `src/distribution.ts`.

Confirm the pair without printing the private key:

```sh
openssl rsa -in ~/.config/personal-helper/extension-private.pem -pubout -outform DER |
  python3 -c 'import sys, base64; print(base64.b64encode(sys.stdin.buffer.read()).decode())'
```

The printed line is the `extensionPublicKey` constant. If the file is missing, this extension id cannot be signed again. A new private key is a new extension id: replace the public key, regenerate `updates.xml` and the allowlist profile, and install the new profile. Already-installed copies will not update across that change.

## Build and sign

From the repo root, with Google Chrome installed:

```sh
pnpm --filter @personal-helper/extension pack:crx
```

`CHROME_BIN` overrides the Chrome binary. `EXTENSION_PRIVATE_KEY` overrides the key path. The command writes `packages/extension/.output/chrome-mv3.crx`. That directory is gitignored. Do not commit the CRX or the private key.

## Publish

1. Bump `packages/extension/package.json` `version`. Chrome versions are one to four dot-separated integers, and a published update must be higher than the installed version.
2. Regenerate `updates.xml` so its `version` and `codebase` match that version. The codebase URL is `https://github.com/krystofspiller/personal-helper/releases/download/extension-v<version>/personal-helper.crx`. `packages/extension/test/distribution.test.ts` fails when the file and the package version disagree.
3. Build and sign.
4. Create a GitHub release tagged `extension-v<version>` and upload `personal-helper.crx` with content type `application/x-chrome-extension`. The release host sends `X-Content-Type-Options: nosniff`. Chrome treats the CRX as installable when the content type is `application/x-chrome-extension`. `gh release upload` often stores `.crx` as `application/octet-stream`, so set the type on upload:

```sh
VERSION=0.0.0
gh release create "extension-v${VERSION}" \
  --repo krystofspiller/personal-helper \
  --title "Extension ${VERSION}" \
  --notes "Personal helper extension ${VERSION}."
RELEASE_ID=$(gh release view "extension-v${VERSION}" --repo krystofspiller/personal-helper --json id --jq .id)
gh api \
  --method POST \
  -H "Content-Type: application/x-chrome-extension" \
  "/repos/krystofspiller/personal-helper/releases/${RELEASE_ID}/assets?name=personal-helper.crx" \
  --input packages/extension/.output/chrome-mv3.crx
```

Check `content_type` on the asset afterwards. It should be `application/x-chrome-extension`.

5. Commit the version bump and `updates.xml` to `main`. Chrome fetches the update manifest from `main`. Until that commit is on `main`, an update check does not see the new version.

## Install

1. Open `macos/personal-helper-allowlist.mobileconfig` and install the profile (System Settings → Privacy & Security → Profiles). It sets `ExtensionInstallAllowlist` for Chrome (`com.google.Chrome`), Edge (`com.microsoft.Edge`), and Brave (`com.brave.Browser`).
2. Quit and reopen the browser. `chrome://policy` should list `ExtensionInstallAllowlist` with this extension's id. Edge and Brave have the same policy page under their own scheme.
3. Turn on developer mode on the extensions page.
4. Download `personal-helper.crx` from the GitHub release and drag it onto that page.

The allowlist is what keeps Chrome from disabling the packed extension after that drag-install. Chrome then checks `update_url` every few hours. A newer version in `updates.xml`, signed with the same key, replaces the installed copy.
