# Distribute the extension as a self-hosted CRX

The installed extension is a CRX signed with a private key that stays off the repo. The public key is in the manifest, `updates.xml` is in the repo, the CRX is a GitHub release, and Chrome updates from that XML. macOS Chrome, Edge, and Brave install it after a one-time allowlist profile, which the repo includes.

## Considered Options

- An unlisted Chrome Web Store listing. Dropped because developer registration has a fee.
- An unpacked extension only. Dropped because Chrome leaves an unpacked extension on its folder and does not check for a new version.

## Consequences

`wxt dev` omits `update_url`, so the copy used while editing stays on the local folder. The allowlist profile is for this extension's id. A profile installed for another extension does not cover it.
