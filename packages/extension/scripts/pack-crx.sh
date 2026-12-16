#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
PACKAGE_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
ROOT=$(CDPATH= cd -- "$PACKAGE_DIR/../.." && pwd)
KEY=${EXTENSION_PRIVATE_KEY:-"$HOME/.config/personal-helper/extension-private.pem"}

if [ ! -f "$KEY" ]; then
  echo "Missing signing key: $KEY" >&2
  echo "The private key stays off the repo. See packages/extension/RELEASING.md." >&2
  exit 1
fi

cd "$PACKAGE_DIR"
KEY_PATH="$KEY" REPO_ROOT="$ROOT" node --experimental-strip-types --input-type=module << 'EOF'
import { realpathSync } from "node:fs";
import { signingKeyStaysOffRepo } from "./src/distribution.ts";

const keyPath = realpathSync(process.env.KEY_PATH ?? "");
const repoRoot = realpathSync(process.env.REPO_ROOT ?? "");
if (!signingKeyStaysOffRepo(keyPath, repoRoot)) {
  console.error(`Refusing to sign with a key inside the repo: ${keyPath}`);
  process.exit(1);
}
EOF

PUBLIC_KEY=$(
  openssl rsa -in "$KEY" -pubout -outform DER 2>/dev/null |
    python3 -c 'import sys, base64; print(base64.b64encode(sys.stdin.buffer.read()).decode())'
)
if [ -z "$PUBLIC_KEY" ]; then
  echo "Could not read a public key from $KEY" >&2
  exit 1
fi

cd "$PACKAGE_DIR"
PUBLIC_KEY="$PUBLIC_KEY" node --experimental-strip-types --input-type=module << 'EOF'
import { extensionPublicKey } from "./src/distribution.ts";

if (process.env.PUBLIC_KEY !== extensionPublicKey) {
  console.error("The signing key does not match the public key in the manifest.");
  process.exit(1);
}
EOF

cd "$ROOT"
pnpm --filter @personal-helper/extension build

CHROME="${CHROME_BIN:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
if [ ! -x "$CHROME" ]; then
  echo "Google Chrome is required to pack the CRX. Set CHROME_BIN to the Chrome binary." >&2
  exit 1
fi

PACK_PROFILE=$(mktemp -d)
trap 'rm -rf "$PACK_PROFILE"' EXIT
"$CHROME" \
  --user-data-dir="$PACK_PROFILE" \
  --no-first-run \
  --no-default-browser-check \
  --disable-extensions \
  --pack-extension="$PACKAGE_DIR/.output/chrome-mv3" \
  --pack-extension-key="$KEY"

echo "Wrote $PACKAGE_DIR/.output/chrome-mv3.crx"
