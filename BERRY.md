# BerryBrowser

BerryBrowser is the browser extension used by [OneBerryWiki](https://github.com/cmictAI0629/oneberrywiki)'s
"Browser connection" feature. It is a fork of [Tencent/BrowserSkill](https://github.com/Tencent/BrowserSkill)
(MIT License, copyright Tencent; see [LICENSE](LICENSE)).

## Differences from upstream

- Remote endpoints may use `ws://` on any host, so IP + HTTP deployments can pair without a trusted
  certificate (`wss://` is still used when the gateway serves HTTPS).
- User-visible branding: name, icon and UI strings say BerryBrowser. Internal identifiers
  (`bsk`, package names, storage keys) are unchanged to keep upstream merges simple.
- OneBerryWiki colors: `packages/ui/src/styles/berry-theme.css` overrides the theme tokens (primary
  `#0891b2`, cool gray surfaces, YaHei / PingFang font) with higher-specificity selectors, so
  `tailwind.css` only gains one `@import`. The in-page overlays (`apps/extension/src/content/*Overlay.tsx`)
  and `assets/function.svg` hard-code the accent color, so they were recolored directly; check them when
  merging upstream.
- Remote pairing first: the popup no longer offers a local / remote switch. Without a remote grant it
  shows OneBerryWiki pairing guidance (instead of "daemon unreachable") with the pairing form open;
  connecting to a local `bsk` daemon moved to a collapsed "local agent (advanced)" section in
  `apps/extension/src/entrypoints/popup/connection-settings.tsx`. The `berryLocalMode` storage flag
  records an explicit local choice (set automatically when a local connection is already live).
  Popup tests follow this UI; `remote-endpoint.test.ts` expects `ws://` on any host.
- Connection settings are expanded by default; the browser name and profile instructions (only needed
  when an agent picks among several browsers) sit in a collapsed "browser identity" section in
  `popup/App.tsx` (since 0.3.2 this wraps upstream's `BrowserProfile`). While unpaired, the top slot
  shows OneBerryWiki pairing guidance; once paired, the raw WebSocket endpoint address moves into a
  collapsed "current connection address" disclosure at the bottom of connection settings so it does
  not clutter the top of the popup or expose server IPs during demos.
- Remote daemon upgrade notice: when `bsk_connection_mode` is `"remote"`, the popup upgrade alert,
  toolbar tooltip, and background notification show OneBerryWiki-specific guidance (asking an admin
  to upgrade the server or download the server-matched extension from Toolbox -> Connectors) without
  exposing `bsk` or the local `bsk update` command.
- Locale merges: berry only renames BrowserSkill → BerryBrowser in upstream strings; when both sides
  change a string, take upstream's text and re-apply the rename.

## Branches and versions

- `main` tracks upstream `Tencent/BrowserSkill` and carries no local changes.
- `berry` (default) = an upstream release + the changes above.
- Versions are `<upstream version>-berry.<N>`, e.g. `0.6.0-berry.6`. The manifest `version` uses a
  4th numeric segment (`0.6.0.6`), `version_name` and the handshake `version` (`__BSK_EXT_VERSION__`,
  a valid SemVer pre-release) carry the suffix (`BERRY_RELEASE` in `apps/extension/wxt.config.ts`),
  and `manifest.key` pins a fixed RSA-2048 public key (`pbchhdaecjeaneahkbbfafbjgjbpoedn`) so
  dragging a new ZIP onto `chrome://extensions` updates the same extension in place without
  creating duplicate copies or losing saved pairing credentials.

## Updating from upstream

```bash
git fetch upstream --tags
git checkout berry
git merge <upstream release commit or tag>   # e.g. ext-v0.3.2
# reset BERRY_RELEASE to "berry.1", fix conflicts, then:
git tag v0.3.2-berry.1 && git push origin berry v0.3.2-berry.1
```

Pushing a `v*-berry.*` tag runs `.github/workflows/berry-release.yml`, which builds the extension and
publishes `BerryBrowser-<version>.zip` on the Releases page. Then update `scripts/browserskill-release.json`
in OneBerryWiki to the new commit so the server bundles the same version.

## Install

Download the zip from the OneBerryWiki "Browser connection" page (recommended; it always matches the
server) or from [Releases](https://github.com/cmictAI0629/BerryBrowser/releases), unzip it, open
`chrome://extensions`, enable Developer mode and choose **Load unpacked**.
