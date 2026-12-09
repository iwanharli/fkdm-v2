// Map library files served from public/vendor:
// - MapLibre loads its worker with new URL(..., import.meta.url), which the Next.js bundler does
//   not emit; it is set with setWorkerUrl.
// - Mapbox GL (3D distribution map) is loaded unbundled with a <script> tag, as from Mapbox's CDN.
//   One patch: MapLibre registers the browser's own Set and Error for its worker messages (a
//   _classRegistryKey that cannot be removed), and Mapbox GL then looks those keys up in its own
//   registry and crashes ("reading 'omit'") once both have run in a tab. The patch makes Mapbox
//   ignore keys it did not register. The script fails if the code it patches changes.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dir = new URL("../public/vendor/", import.meta.url);
mkdirSync(dir, { recursive: true });
const pkgDir = (pkg) => dirname(require.resolve(`${pkg}/package.json`));

copyFileSync(
  join(pkgDir("maplibre-gl"), "dist/maplibre-gl-worker.mjs"),
  new URL("maplibre-gl-worker.mjs", dir),
);

let mapbox = readFileSync(join(pkgDir("mapbox-gl"), "dist/mapbox-gl.js"), "utf8");
const registry = mapbox.match(
  /Object\.defineProperty\(\w+,"_classRegistryKey",\{value:\w+,writable:!1\}\),([\w$]+)\[\w+\]=\{klass:/,
)?.[1];
const lookup = /const (\w+)=(\w+)\.constructor\|\|Object,(\w+)=\1\._classRegistryKey;/g;
const found = registry ? [...mapbox.matchAll(lookup)].length : 0;
if (found !== 1)
  throw new Error(
    `mapbox-gl patch: expected the class registry and one lookup, found ${found}; review scripts/copy-map-workers.mjs for this mapbox-gl version.`,
  );
mapbox = mapbox.replace(
  lookup,
  (_, klass, obj, key) =>
    `const ${klass}=${obj}.constructor||Object,${key}=${registry}[${klass}._classRegistryKey]?${klass}._classRegistryKey:void 0;`,
);
writeFileSync(new URL("mapbox-gl.js", dir), mapbox);
