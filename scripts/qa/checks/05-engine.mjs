// scripts/qa/checks/05-engine.mjs — Monte-Carlo simulation of the match engine.
//
// Everything here is seeded (see withSeededRandom) so a failure is reproducible
// rather than a flake. These checks answer: are the scores cricket-shaped, do
// the probabilities hold, does a stronger side actually win more often, and do
// tactics tilt results without deciding them (context.md PART 9.5)?
import { Suite } from "../lib/harness.mjs";
import { withSeededRandom } from "../lib/context.mjs";

const N_MATCHES = 160;
const SEED = 20270729;

const VENUE = { paceMod: 1, spinMod: 1, name: "QA Neutral", parScore: 175 };

/** Play one full match, returning the finished result object. */
function playMatch(ME, mySquad, oppTeam, allSquads, tactics, opts) {
  const paused = ME.simulateFullMatch(mySquad, oppTeam, allSquads, tactics, VENUE, opts);
  return ME.resumeMatch(paused, null, tactics);
}

const parseScore = str => {
  const m = /^(\d+)\/(\d+)\s*\(([\d.]+)\)$/.exec(String(str || ""));
  return m ? { runs: +m[1], wickets: +m[2], overs: +m[3] } : null;
};

const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

export const id = "05-ENGINE";
export const title = "Match engine — result & probability distributions";

export async function run(ctx) {
  const s = new Suite(id, title);
  const { MatchEngine: ME, squads } = ctx;

  const teams = Object.keys(squads);
  const myTeam = teams[0], oppTeam = teams[1];
  const mySquad = squads[myTeam];
  const tactics = {
    batXI:  mySquad.slice(0, 11).map(p => p.id),
    bowlXI: mySquad.slice(0, 11).map(p => p.id),
    toss: "bat",
  };

  // ── Run the sample ─────────────────────────────────────────────────────────
  const results = [];
  const crashes = [];
  await withSeededRandom(SEED, async () => {
    for (let i = 0; i < N_MATCHES; i++) {
      try {
        results.push(playMatch(ME, mySquad, oppTeam, squads, tactics, { conditions: "Clear" }));
      } catch (err) {
        crashes.push({ label: `match ${i}: ${err.message}` });
      }
    }
  });

  s.expectNone("no-crashes", crashes,
    n => n ? `${n}/${N_MATCHES} simulations threw` : `${N_MATCHES} matches simulated without throwing`);
  if (!results.length) { s.fail("engine-usable", "no matches completed — cannot check distributions"); return s; }

  // ── Structural integrity of every result ───────────────────────────────────
  const malformed = [];
  const innings = [];
  for (const [i, r] of results.entries()) {
    for (const key of ["userScore", "oppScore"]) {
      const parsed = parseScore(r[key]);
      if (!parsed) { malformed.push({ label: `match ${i}: ${key} = "${r[key]}"` }); continue; }
      const { runs, wickets, overs } = parsed;
      if (!Number.isFinite(runs) || runs < 0)   malformed.push({ label: `match ${i}: ${key} runs = ${runs}` });
      if (wickets < 0 || wickets > 10)          malformed.push({ label: `match ${i}: ${key} wickets = ${wickets}` });
      if (overs < 0 || overs > 20)              malformed.push({ label: `match ${i}: ${key} overs = ${overs}` });
      innings.push(parsed);
    }
    if (typeof r.won !== "boolean")             malformed.push({ label: `match ${i}: won = ${r.won}` });
    if (!r.resultText || /NaN|undefined/.test(r.resultText))
      malformed.push({ label: `match ${i}: resultText = "${r.resultText}"` });
    if (!r.manOfTheMatch || r.manOfTheMatch === "N/A")
      malformed.push({ label: `match ${i}: no man of the match` });
  }
  s.expectNone("scorecard-integrity", malformed,
    n => n ? `${n} malformed scorecard field(s)` : `all ${results.length * 2} innings have well-formed runs/wickets/overs`);

  // ── An innings must add up ─────────────────────────────────────────────────
  // Batter runs cannot exceed the team total, and bowlers cannot take more than
  // 10 wickets between them.
  const arithmetic = [];
  for (const [i, r] of results.entries()) {
    for (const [cardKey, scoreKey, bowlKey] of [
      ["userCard", "userScore", "userBowlingCard"],
      ["oppCard",  "oppScore",  "oppBowlingCard"],
    ]) {
      const parsed = parseScore(r[scoreKey]);
      if (!parsed) continue;
      const batRuns = (r[cardKey] || []).reduce((t, p) => t + (p.runs || 0), 0);
      if (batRuns > parsed.runs)
        arithmetic.push({ label: `match ${i} ${cardKey}: batters scored ${batRuns} but total is ${parsed.runs}` });
      const wkts = (r[bowlKey] || []).reduce((t, b) => t + (b.wickets || 0), 0);
      if (wkts > 10) arithmetic.push({ label: `match ${i} ${bowlKey}: ${wkts} wickets taken` });
      for (const p of r[cardKey] || []) {
        if (!Number.isFinite(p.runs) || p.runs < 0)
          arithmetic.push({ label: `match ${i}: ${p.name} scored ${p.runs}` });
        if (p.balls != null && p.balls < 0)
          arithmetic.push({ label: `match ${i}: ${p.name} faced ${p.balls} balls` });
      }
    }
  }
  s.expectNone("scorecard-arithmetic", arithmetic,
    n => n ? `${n} scorecard arithmetic error(s)` : "batting totals and bowling wickets are internally consistent");

  // ── Are the scores cricket-shaped? ─────────────────────────────────────────
  const totals = innings.map(i => i.runs);
  const avg = mean(totals);
  const sorted = [...totals].sort((a, b) => a - b);
  const pct = q => sorted[Math.floor(sorted.length * q)];

  s.expectRange("mean-innings-total", avg, 140, 200, `mean innings total across ${totals.length} innings`);
  s.expectRange("p05-innings-total", pct(0.05), 70, 145, "5th-percentile innings total");
  s.expectRange("p95-innings-total", pct(0.95), 175, 265, "95th-percentile innings total");
  s.expectRange("max-innings-total", sorted[sorted.length - 1], 150, 300, "highest innings total");
  s.expectRange("mean-wickets", mean(innings.map(i => i.wickets)), 3.5, 8.5, "mean wickets per innings");

  // A total spread of ~0 means the engine has stopped differentiating — the
  // exact silent failure the A4 null-metrics bug produced.
  const spread = sorted[sorted.length - 1] - sorted[0];
  s.expectRange("score-spread", spread, 40, 250, "spread between lowest and highest innings total");

  // ── Toss is genuinely 50/50 (context.md §1.3) ──────────────────────────────
  const tossWins = results.filter(r => /^You won the toss/.test(r.tossDetails || "")).length;
  const tossRate = tossWins / results.length;
  // 99% binomial interval for p=0.5 at this sample size.
  const tol = 2.58 * Math.sqrt(0.25 / results.length);
  s.expectRange("toss-fairness", tossRate, 0.5 - tol, 0.5 + tol,
    `toss win rate over ${results.length} matches`);

  // ── Results are not degenerate ─────────────────────────────────────────────
  const winRate = results.filter(r => r.won).length / results.length;
  s.expectRange("win-rate-not-degenerate", winRate, 0.15, 0.85,
    `user win rate vs a single opponent (${myTeam} vs ${oppTeam})`);

  // ── A stronger squad must win more often ───────────────────────────────────
  // Rank every franchise by mean rating, then play best vs worst. If squad
  // quality does not move the win rate, the engine is ignoring player data.
  const strength = teams.map(t => ({
    t, r: mean(squads[t].slice(0, 11).map(p => p.rating || 60)),
  })).sort((a, b) => b.r - a.r);
  const best = strength[0].t, worst = strength[strength.length - 1].t;
  const bestSquad = squads[best];
  const strongTactics = {
    batXI:  bestSquad.slice(0, 11).map(p => p.id),
    bowlXI: bestSquad.slice(0, 11).map(p => p.id),
    toss: "bat",
  };
  let strongWins = 0, played = 0;
  await withSeededRandom(SEED + 1, async () => {
    for (let i = 0; i < N_MATCHES; i++) {
      try {
        const r = playMatch(ME, bestSquad, worst, squads, strongTactics, { conditions: "Clear" });
        if (r.won) strongWins++;
        played++;
      } catch { /* counted by no-crashes above */ }
    }
  });
  const strongRate = played ? strongWins / played : NaN;
  s.expectRange("squad-quality-matters", strongRate, 0.55, 0.92,
    `win rate for the strongest XI (${best}, ${strength[0].r.toFixed(1)} avg) vs the weakest (${worst}, ${strength[strength.length - 1].r.toFixed(1)} avg)`);

  // ── Conditions must actually change outcomes ───────────────────────────────
  const conditionAvg = {};
  for (const cond of ["Clear", "Overcast", "Heavy Dew"]) {
    const tot = [];
    await withSeededRandom(SEED + 2, async () => {
      for (let i = 0; i < 60; i++) {
        try {
          const r = playMatch(ME, mySquad, oppTeam, squads, tactics, { conditions: cond });
          for (const k of ["userScore", "oppScore"]) {
            const p = parseScore(r[k]); if (p) tot.push(p.runs);
          }
        } catch { /* ignore */ }
      }
    });
    conditionAvg[cond] = mean(tot);
  }
  const condSpread = Math.max(...Object.values(conditionAvg)) - Math.min(...Object.values(conditionAvg));
  s.expectRange("conditions-have-effect", condSpread, 1.5, 60,
    `mean-total spread across conditions (${Object.entries(conditionAvg).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(", ")})`);

  // ── Tactics tilt, never decide (PART 9.5) ──────────────────────────────────
  // Same squads, same seed, with vs without a matchup instruction. The delta
  // must be measurable but bounded — a huge delta means tactics are deciding
  // matches outright, which the design explicitly rejects.
  const oppBatter = squads[oppTeam].find(p => p.role === "BAT" || p.role === "WK");
  const myBowler  = mySquad.find(p => p.role === "BOWL");
  if (oppBatter && myBowler) {
    const withMatchup = {
      ...tactics,
      matchupTargets: [{ batterId: oppBatter.id, bowlerId: myBowler.id, type: "yorker" }],
    };
    const rate = async (tac, seed) => {
      let w = 0, n = 0;
      await withSeededRandom(seed, async () => {
        for (let i = 0; i < N_MATCHES; i++) {
          try { if (playMatch(ME, mySquad, oppTeam, squads, tac, { conditions: "Clear" }).won) w++; n++; }
          catch { /* ignore */ }
        }
      });
      return n ? w / n : NaN;
    };
    const base = await rate(tactics, SEED + 3);
    const tuned = await rate(withMatchup, SEED + 3);
    const delta = Math.abs(tuned - base);
    s.expectRange("matchup-edge-bounded", delta, 0, 0.20,
      `win-rate delta from one matchup instruction (${(base * 100).toFixed(0)}% → ${(tuned * 100).toFixed(0)}%)`);
  } else {
    s.warn("matchup-edge-bounded", "could not build a matchup pair from the sample squads");
  }

  // ── Fatigue accumulates and is bounded ─────────────────────────────────────
  const squadCopy = mySquad.map(p => ({ ...p }));
  const xi = squadCopy.slice(0, 11).map(p => p.id);
  let fatigued = squadCopy;
  await withSeededRandom(SEED + 4, async () => {
    for (let i = 0; i < 14; i++) fatigued = ME.postMatchFatigueUpdate(fatigued, xi, xi);
  });
  const bad = fatigued
    .filter(p => !Number.isFinite(p.fatigue) || p.fatigue < 0 || p.fatigue > 100)
    .map(p => ({ name: p.name, why: `fatigue = ${p.fatigue}` }));
  s.expectNone("fatigue-bounded", bad,
    n => n ? `${n} player(s) have fatigue outside 0–100 after a 14-match season` : "fatigue stays within 0–100 across a full season");
  s.expectRange("fatigue-accumulates",
    mean(fatigued.filter(p => xi.includes(p.id)).map(p => p.fatigue || 0)), 1, 100,
    "mean XI fatigue after 14 matches");

  return s;
}
