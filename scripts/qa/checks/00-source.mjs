// scripts/qa/checks/00-source.mjs — source-level regression guards.
//
// This suite mechanises context.md PART 4 ("REGRESSION GREP MARKERS"). That list
// exists because fixes in this project have repeatedly been undone by a stale
// file being reintroduced. Checking the markers by hand is exactly the kind of
// step that gets skipped, so it runs here instead.
import { Suite } from "../lib/harness.mjs";
import { readFile } from "node:fs/promises";
import path from "node:path";

// PART 4 markers. `must` = the fix is present; `mustNot` = the bug is absent.
const MARKERS = [
  { file: "src/AuctionComponents.jsx", must: ["width: 48", "height: 48"], why: "pool/squad panel images must be 48px, not 36" },
  { file: "src/AuctionComponents.jsx", must: ["isHot ? myColor"],          why: "card hue must follow the bidder's colour (isHot ? activeColor is the bug)" },
  { file: "src/AuctionComponents.jsx", must: ["height: 300"],              why: "auction cards are fixed-height" },
  { file: "src/AuctionComponents.jsx", mustNot: [">AI</div>", '"AI BID"'], why: "AI bid labels were removed from the auction card" },
  // E1's original "pickBowler must honour tactics.bowlXI ordering" marker is
  // retired (tactics automation, 2026-07-29): that preference was
  // deliberately removed — bowling changes are fully automated, no per-user
  // ordering input. Do NOT reintroduce a `must: ["tactics?.bowlXI"]` marker
  // expecting a bowler-order preference; the string still appears in
  // MatchEngine.js for an unrelated reason (padding the bowling XI array),
  // which would make a naive marker a false pass on dead intent.
  { file: "src/EngineUtils.js",        must: ["function phaseSuitabilityScore"], why: "E1 bowler phase-suitability scoring — relocated from MatchEngine.js (tactics automation, 2026-07-29) as a phase-fit tiebreak inside selectAutoBowler; a pure metric helper, same category as the other relocated matchup functions" },
  { file: "src/MatchEngine.js",        mustNot: ["function phaseSuitabilityScore"], why: "must not be duplicated back into MatchEngine.js once relocated to EngineUtils.js" },
  { file: "src/MatchEngine.js",        must: ["tactics?.matchupTargets?.find"], why: "E2 resolveBall must read matchup targets — still fed by the surviving TimeoutModal insight system (App.jsx handleApplyInsight), not by the removed MatchdayTacticsUI assignment panel" },
  { file: "src/EngineUtils.js",        must: ["export function selectAutoBowler", "export function canBowlerBowlOver", "export function getSquadCoverage"], why: "tactics automation (2026-07-29) — automated bowler selection and squad threat-coverage summary" },
  { file: "src/MatchEngine.js",        mustNot: ["function pickBowler("],   why: "pickBowler was replaced by selectBowlerForOver (wraps EngineUtils' selectAutoBowler) — tactics automation, 2026-07-29" },
  { file: "src/MatchComponents.jsx",   mustNot: ["function MatchupPlanner", "matchupTargets, onUpdate", "ASSIGN</button>"], why: "the manual per-over bowler-assignment panel was removed (tactics automation, 2026-07-29) — replaced by Threat Coverage (getSquadCoverage)" },
  { file: "src/MatchComponents.jsx",   must: ["useCallback"],              why: "BallByBallVisualizer calls useCallback but it was missing from the React import — a pre-existing bug (predates this session) that blanked the entire app on every live match; found and fixed 2026-07-29" },
  { file: "src/App.jsx",               must: ["simulateLeagueStageBackplane"],  why: "E3 — dropped in a refactor once already" },
  { file: "src/App.jsx",               must: ["Math.max(0,"],             why: "A1 purse guards in the SOLD handler" },
  { file: "src/MatchComponents.jsx",   must: ["TossDecisionOverlay", "deriveTossRecos"], why: "D3 toss overlay" },
  { file: "src/MatchComponents.jsx",   must: ["generateMidInningsInsights", "generateChaseInsights"], why: "E5 timeout insights" },
  // Bug sprint 2026-07-29 (round 2): the tactics screen had drifted from the
  // rest of the design without anyone deleting the leftovers.
  { file: "src/MatchComponents.jsx",   mustNot: ["targetBowler", "Designated Target Bowler"], why: "the Target Bowler field was never read by MatchEngine.js — a dead control that looked like a real tactic. MatchupPlanner/matchupTargets is the real, engine-wired mechanism" },
  { file: "src/App.jsx",               mustNot: ["Aggressive pushes for boundaries"], why: "the tactics help banner described the Aggressive/Defensive/Balanced preset system, which context.md PART 7.4 says was PERMANENTLY REMOVED — do not reintroduce" },
  { file: "src/App.jsx",               must: ["MY SQUAD"],                     why: "the season dashboard was a dead end with no way back to squad/XI management between matches" },
];

export const id = "00-SOURCE";
export const title = "Regression markers & pipeline drift";

export async function run(ctx) {
  const s = new Suite(id, title);

  // ── PART 4 markers ─────────────────────────────────────────────────────────
  const missing = [], resurrected = [];
  for (const m of MARKERS) {
    const src = ctx.sourceFiles[m.file];
    if (src === undefined) { missing.push({ label: `${m.file} — file not found` }); continue; }
    for (const needle of m.must || []) {
      if (!src.includes(needle)) missing.push({ label: `${m.file} lost "${needle}" — ${m.why}` });
    }
    for (const needle of m.mustNot || []) {
      if (src.includes(needle)) resurrected.push({ label: `${m.file} contains "${needle}" — ${m.why}` });
    }
  }
  s.expectNone("part4-must-markers", missing,
    n => n ? `${n} documented fix marker(s) have disappeared — a stale file was probably reintroduced` : `all ${MARKERS.length} PART 4 marker groups present`);
  s.expectNone("part4-mustnot-markers", resurrected,
    n => n ? `${n} known-bad pattern(s) are back` : "no known-bad patterns present");

  // ── P() signature drift between Data.js and the generator ──────────────────
  // Data.js is pipeline-generated. If the generator emits an older P() than the
  // one Data.js carries, re-running the pipeline silently destroys fields.
  // This is exactly how the A4 catastrophe happened (metrics landing in
  // imageUrl because a stale parameter was still in the signature).
  const dataJs = ctx.sourceFiles["src/Data.js"] || "";
  const liveSig = /function P\(([^)]*)\)/.exec(dataJs)?.[1] || "";
  const liveParams = liveSig.split(",").map(x => x.trim()).filter(Boolean);

  const genPath = path.join(ctx.ROOT, "scripts", "Data_js_generation.py");
  let genParams = null;
  try {
    const gen = await readFile(genPath, "utf8");
    const m = /function P\(([^)]*)\)/.exec(gen);
    if (m) genParams = m[1].split(",").map(x => x.trim()).filter(Boolean);
  } catch { /* generator not present — nothing to compare */ }

  if (!genParams) {
    s.warn("pipeline-signature", "could not read the P() signature out of scripts/Data_js_generation.py");
  } else {
    const lost = liveParams.filter(p => !genParams.includes(p));
    s.expectNone("pipeline-signature", lost.map(p => ({ label: `"${p}" is in Data.js's P() but NOT in Data_js_generation.py — regenerating would drop it` })),
      n => n ? `the data generator is ${n} field(s) behind Data.js — DO NOT run the pipeline until it is updated`
             : "Data.js and the generator agree on the P() signature");
  }

  // The fields whose loss would be most damaging, asserted explicitly.
  for (const field of ["metrics", "ipl26Runs", "fileKey"]) {
    const present = new RegExp(`\\b${field}\\b`).test(dataJs);
    if (!present) s.fail("critical-fields", `Data.js no longer references "${field}" — a regression has wiped it`);
  }
  if (!s.results.some(r => r.check === "critical-fields")) {
    s.ok("critical-fields", "metrics, ipl26Runs and fileKey all still present in Data.js");
  }

  // ── fileKey generation must stay in step with the pipeline ─────────────────
  // Both sides normalise player names to an image key. They must agree, or
  // headshots 404 behind the onError fallback.
  const collapses = /replace\(\/\[\^a-z0-9\]\+\/g/.test(dataJs);
  s.expectNone("filekey-collapses-runs", collapses ? [] : [{ label: 'P() uses a per-character replace — "T. Natarajan" keys to t--natarajan.png' }],
    n => n ? "the fileKey generator does not collapse punctuation runs" : "fileKey collapses punctuation runs (T. Natarajan → t-natarajan)");

  // ── Dead files must stay out of the live import graph ──────────────────────
  // context.md PART 8 lists these as unused. If one gets imported again it is
  // almost always a stale-file reintroduction.
  const DEAD = ["Data1", "Engine", "Components", "ExtendedPlayerData", "PlayerImageRegistry"];
  const live = ["src/App.jsx", "src/MatchEngine.js", "src/EngineUtils.js", "src/SharedComponents.jsx",
                "src/AuctionComponents.jsx", "src/MatchComponents.jsx", "src/PlayoffComponents.jsx", "src/main.jsx"];
  const revived = [];
  for (const f of live) {
    const src = ctx.sourceFiles[f];
    if (!src) continue;
    for (const dead of DEAD) {
      if (new RegExp(`from\\s+['"]\\./${dead}['"]`).test(src)) revived.push({ label: `${f} imports the dead module ./${dead}` });
    }
  }
  s.expectNone("dead-files-stay-dead", revived,
    n => n ? `${n} dead module(s) have been imported back into the live graph` : "no dead modules in the live import graph");

  return s;
}
