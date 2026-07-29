// scripts/qa/lib/baseline.mjs
//
// A gate that is red on day one gets ignored by day three. The baseline records
// failures that are known, understood, and deliberately not fixed yet. The gate
// then blocks on NEW failures only.
//
// It ratchets in one direction: when a baselined check starts passing, the run
// tells you to delete the entry, so the baseline can only shrink unless someone
// consciously adds to it.
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./context.mjs";

export const BASELINE_PATH = path.join(ROOT, "scripts", "qa", "baseline.json");

export const keyOf = (suite, result) => `${suite.id}/${result.check}`;

export async function loadBaseline() {
  if (!existsSync(BASELINE_PATH)) return {};
  try {
    return JSON.parse(await readFile(BASELINE_PATH, "utf8"));
  } catch (err) {
    console.error(`  baseline.json is not valid JSON (${err.message}) — treating it as empty`);
    return {};
  }
}

/**
 * Split this run's failures against the baseline.
 *   fresh  — not baselined. These block the push.
 *   known  — baselined. Reported, does not block.
 *   stale  — baselined but now passing. Should be deleted from the baseline.
 */
export function classify(suites, baseline) {
  const fresh = [], known = [], stale = [];
  const seen = new Set();

  for (const suite of suites) {
    for (const r of suite.results) {
      const key = keyOf(suite, r);
      seen.add(key);
      if (r.level === "FAIL") {
        (baseline[key] ? known : fresh).push({ key, suite, result: r });
      } else if (r.level === "PASS" && baseline[key]) {
        stale.push({ key, entry: baseline[key] });
      }
    }
  }
  // Baselined keys whose check no longer exists at all.
  for (const key of Object.keys(baseline)) {
    if (!seen.has(key)) stale.push({ key, entry: baseline[key], removed: true });
  }
  return { fresh, known, stale };
}

export async function writeBaseline(suites, existing) {
  const next = { ...existing };
  const today = new Date().toISOString().slice(0, 10);
  let added = 0;
  for (const suite of suites) {
    for (const r of suite.results) {
      if (r.level !== "FAIL") continue;
      const key = keyOf(suite, r);
      if (next[key]) continue;
      next[key] = {
        reason: r.msg,
        added: today,
        note: "TODO: replace this with why it is accepted, and a tracking id.",
      };
      added++;
    }
  }
  // Drop entries that now pass, so the file cannot rot.
  const { stale } = classify(suites, next);
  for (const { key } of stale) delete next[key];

  await writeFile(BASELINE_PATH, JSON.stringify(next, null, 2) + "\n", "utf8");
  return { added, removed: stale.length, total: Object.keys(next).length };
}
