// MapLibre loads its web worker with new URL(..., import.meta.url), which the Next.js bundler
// does not emit. Copy the worker into public/ so it can be served and set with setWorkerUrl.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const source = join(
  dirname(require.resolve("maplibre-gl/package.json")),
  "dist/maplibre-gl-worker.mjs",
);
const target = new URL("../public/vendor/maplibre-gl-worker.mjs", import.meta.url);
mkdirSync(new URL(".", target), { recursive: true });
copyFileSync(source, target);
