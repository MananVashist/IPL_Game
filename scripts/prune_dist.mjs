// scripts/prune_dist.mjs — drop pipeline source data from the shipped build.
//
// Vite copies everything in public/ into dist/. Several of those trees are
// inputs to the Python data pipeline, not app assets, and none of them are
// referenced at runtime (verified by grep across src/ — the menu background is
// now the pure dot-grid in PageBackground, so misc/title is dead too):
//
//   teamhtmls/  10 scraped IPL team pages          (squad membership source, §1.4)
//   misc/       ESPNcricinfo Statsguru exports,    (2026 stats + auction prices)
//               auction_price.txt, unused title photos
//   mockups/    design mockups
//
// Shipping them publishes third-party scraped HTML verbatim on a public URL and
// adds ~3.9MB to both the web deploy and the APK, for no functional gain.
//
// They stay in public/ — the pipeline scripts read them from there. This only
// prunes the build output.
import { rm, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIST = path.join(ROOT, "dist");

const PRUNE = ["teamhtmls", "misc", "mockups"];

if (!existsSync(DIST)) {
  console.error("prune_dist: no dist/ — run the build first");
  process.exit(1);
}

async function dirSize(dir) {
  const { readdir } = await import("node:fs/promises");
  let total = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    total += entry.isDirectory() ? await dirSize(p) : (await stat(p)).size;
  }
  return total;
}

let freed = 0;
for (const name of PRUNE) {
  const target = path.join(DIST, name);
  if (!existsSync(target)) continue;
  freed += await dirSize(target);
  await rm(target, { recursive: true, force: true });
}

if (freed) console.log(`prune_dist: removed ${(freed / 1024 / 1024).toFixed(1)}MB of pipeline source data from dist/`);
