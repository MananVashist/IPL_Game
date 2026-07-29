// scripts/qa/lib/context.mjs
// Loads everything the checks need exactly once and hands it round as `ctx`.
//
// NOTE: src/Data.js is a plain ESM module, so Node can import it directly. Do
// NOT import src/tactics.js here — it does `import x from './data/tactics_db.json'`,
// which Vite resolves but Node rejects without an import attribute. Read the
// JSON off disk instead.

import { readFile, readdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));
export const SRC = path.join(ROOT, "src");
export const PUBLIC = path.join(ROOT, "public");

const imp = rel => import(pathToFileURL(path.join(ROOT, rel)).href);

async function readJSON(rel) {
  const p = path.join(ROOT, rel);
  if (!existsSync(p)) return null;
  return JSON.parse(await readFile(p, "utf8"));
}

async function listDir(rel) {
  const p = path.join(ROOT, rel);
  if (!existsSync(p)) return [];
  return readdir(p);
}

export async function buildContext() {
  const Data        = await imp("src/Data.js");
  const EngineUtils = await imp("src/EngineUtils.js");
  const MatchEngine = await imp("src/MatchEngine.js");

  const squads     = Data.SQUADS_BASE_DATA;
  const freeAgents = Data.FREE_AGENTS || [];

  // Every player, tagged with the franchise they belong to (null = free agent).
  const players = [];
  for (const [team, list] of Object.entries(squads)) {
    for (const p of list) players.push({ ...p, __team: team });
  }
  for (const p of freeAgents) players.push({ ...p, __team: null });

  const playerImages = await listDir("public/players");
  const teamLogos    = await listDir("public/TeamLogos");

  // Source files we scan for hardcoded asset paths / banned identifiers.
  const sourceFiles = {};
  for (const f of await listDir("src")) {
    if (!/\.(jsx?|mjs)$/.test(f)) continue;
    sourceFiles[`src/${f}`] = await readFile(path.join(SRC, f), "utf8");
  }

  const tacticsDb = await readJSON("src/data/tactics_db.json");

  return {
    ROOT, SRC, PUBLIC,
    Data, EngineUtils, MatchEngine,
    squads, freeAgents, players,
    playerImages: new Set(playerImages),
    playerImageList: playerImages,
    teamLogos: new Set(teamLogos),
    sourceFiles,
    tacticsDb,
    TEAM_META: Data.TEAM_META,
    fileSize: async rel => {
      const p = path.join(ROOT, rel);
      if (!existsSync(p)) return null;
      return (await stat(p)).size;
    },
    exists: rel => existsSync(path.join(ROOT, rel)),
  };
}

/** Deterministic PRNG so Monte-Carlo checks are reproducible run to run. */
export function seededRandom(seed = 20270729) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Swap Math.random for a seeded stream while `fn` runs. */
export async function withSeededRandom(seed, fn) {
  const real = Math.random;
  Math.random = seededRandom(seed);
  try {
    return await fn();
  } finally {
    Math.random = real;
  }
}
