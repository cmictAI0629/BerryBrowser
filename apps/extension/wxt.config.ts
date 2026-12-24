import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";
import { DEFAULT_DAEMON_WS_URL } from "./src/transport/generated/methods";

// Resolve the extension's own version once at config-evaluation time
// so every entrypoint sees the same string. Reading package.json this
// way avoids the "JSON-import the entire manifest into the bundle"
// trap (review M3 fix to round-1) — only the `version` field reaches
// the production bundle via Vite's `define`.
const here = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(resolve(here, "package.json"), "utf8")) as { version: string };
const EXTENSION_VERSION = pkg.version;
let EXTENSION_BUILD = "unknown";
try {
  EXTENSION_BUILD = execFileSync("git", ["describe", "--always", "--dirty"], {
    cwd: here,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {
  /* Source archives need not contain Git metadata. */
}
// OneBerryWiki: BerryBrowser release suffix, shown as the manifest version_name and reported in
// system.handshake (`__BSK_EXT_VERSION__`) as a SemVer pre-release (`0.6.0-berry.6`) so OneBerryWiki
// displays the full release version and detects patch updates. Manifest `version` uses a 4th numeric
// segment (`0.6.0.6`) and a fixed public `key` so dragging a new ZIP onto chrome://extensions always
// updates the same extension ID in place without creating duplicates or losing pairing credentials.
const BERRY_RELEASE = "berry.6";
const BERRY_REVISION = Number(BERRY_RELEASE.split(".")[1] ?? "0") || 0;
const MANIFEST_VERSION = BERRY_REVISION > 0 ? `${EXTENSION_VERSION}.${BERRY_REVISION}` : EXTENSION_VERSION;
const FULL_EXTENSION_VERSION = `${EXTENSION_VERSION}-${BERRY_RELEASE}`;
// Public RSA-2048 SubjectPublicKeyInfo (DER base64); pins the Chrome extension ID to
// `pbchhdaecjeaneahkbbfafbjgjbpoedn` across unpacked loads and drag-and-drop ZIP installs.
const BERRY_MANIFEST_PUBLIC_KEY =
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuYn9dMv5h7AiQYgOQqaoF4IUXD14sNZU4Rc7M01y0h639AHoDbSHY2pu52bto9BHu5upvU4DZvYNG4dR4r8FOcDjpKNDqDaNPMbNv6ot85/z0XfwT1EmVVGiTOJzRgk0ieeyRTxeXhBs7yE7F1bz73d+X44Ue4e5OEIMWpiXXlhfvGZIJtG17UFnFOKQ+FrbWVIjHU+HTNoaHDFE1GCywWFh36v3HNAvigISqWSMsMwD3Sln5W+ro3Hquq1lBJa0qxVg4FhaP0VXD6N9gfl3jzFEi0uDhIw6oYRZ/nYr/7bl1hCI6OeBPyWOxbVgj+RTTJvZyrt8EPaXDwsuqPoe8wIDAQAB";
const LOGO_PATH = resolve(here, "assets/logo.png");

const resolvePackageSource = (pkg: string) => resolve(here, `../../packages/${pkg}/src/index.ts`);

// browser-skill extension: MV3, talks to local bsk daemon over WebSocket.
export default defineConfig({
  srcDir: "src",
  outDir: "dist",
  modules: ["@wxt-dev/module-react"],
  hooks: {
    "build:manifestGenerated": (_wxt, manifest) => {
      if (manifest.content_scripts?.length === 0) {
        delete manifest.content_scripts;
      }
      if (manifest.host_permissions?.includes("<all_urls>")) {
        manifest.host_permissions = ["<all_urls>"];
      }
    },
  },
  manifest: {
    name: "BerryBrowser",
    version: MANIFEST_VERSION,
    version_name: FULL_EXTENSION_VERSION,
    key: BERRY_MANIFEST_PUBLIC_KEY,
    description:
      "OneBerryWiki browser connector: let AI agents use your logged-in browser in a separate Agent Window. Based on BrowserSkill.",
    // Flat debugger sessions are required to address out-of-process iframes.
    minimum_chrome_version: "125",
    permissions: [
      "alarms",
      "activeTab",
      "debugger",
      "downloads",
      "idle",
      "notifications",
      "offscreen",
      "scripting",
      "tabs",
      "tabGroups",
      "storage",
      "webNavigation",
      "windows",
    ],
    host_permissions: ["<all_urls>"],
    icons: {
      16: "icon/logo.png",
      32: "icon/logo.png",
      48: "icon/logo.png",
      128: "icon/logo.png",
    },
    action: {
      default_title: "BerryBrowser",
      default_icon: {
        16: "icon/logo.png",
        32: "icon/logo.png",
        48: "icon/logo.png",
        128: "icon/logo.png",
      },
    },
  },
  vite: (env) => ({
    plugins: [
      tailwindcss(),
      {
        name: "browser-skill-intern-logo-icon",
        generateBundle() {
          this.emitFile({
            type: "asset",
            fileName: "icon/logo.png",
            source: readFileSync(LOGO_PATH),
          });
        },
      },
      ...(env.mode === "production"
        ? [
            {
              name: "browser-skill-strip-output-validators",
              enforce: "pre" as const,
              load(id: string) {
                if (
                  id.replaceAll("\\", "/").endsWith("/src/transport/generated/output-validators.js")
                ) {
                  return "export {};";
                }
                return null;
              },
            },
          ]
        : []),
    ],
    define: {
      __BSK_EXT_BUILD__: JSON.stringify(EXTENSION_BUILD),
      __BSK_EXT_VERSION__: JSON.stringify(FULL_EXTENSION_VERSION),
      __BSK_DAEMON_WS_URL__: JSON.stringify(process.env.BSK_DAEMON_WS_URL ?? DEFAULT_DAEMON_WS_URL),
    },
    resolve: {
      alias: {
        "@browser-skill/i18n/react": resolve(here, "../../packages/i18n/src/react.tsx"),
        "@browser-skill/i18n": resolvePackageSource("i18n"),
      },
    },
  }),
});
