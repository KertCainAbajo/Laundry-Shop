// MapLibre GL v6 loads its tile worker from "./maplibre-gl-worker.mjs" next to its own file.
// After Next.js bundles MapLibre that path no longer exists, so tiles never load.
// We copy the worker into public/ and point MapLibre at it (see lib/maplibre.ts).
// Runs automatically on postinstall, predev and prebuild.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve("maplibre-gl/package.json"));
const src = join(pkgDir, "dist", "maplibre-gl-worker.mjs");
const outDir = join(root, "public", "maplibre");
mkdirSync(outDir, { recursive: true });
copyFileSync(src, join(outDir, "maplibre-gl-worker.mjs"));
console.log("Copied MapLibre worker → public/maplibre/maplibre-gl-worker.mjs");
