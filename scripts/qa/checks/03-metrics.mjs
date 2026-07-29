// scripts/qa/checks/03-metrics.mjs — the 15-metric system that now drives both
// card display (B2) and the match-engine duel (E7).
//
// The headline check here is the A4 regression guard. A stale `imageUrl`
// parameter in the P() constructor once shifted every argument along, so EVERY
// player silently had metrics === null — and getMetricSafe's bracket defaults
// masked it, so the game still "worked" while every player played identically.
// That bug is invisible without an explicit coverage assertion.
import { Suite } from "../lib/harness.mjs";

const BAT_GROUPS = {
  pace_vs: ["swing", "bouncer", "line_and_length", "yorker", "slower_ball"],
  spin_vs: ["turn", "bounce", "googly_doosra", "drift", "topspin"],
};
const BOWL_FIELDS = [
  "swing", "bouncer", "yorker", "line_and_length", "slower_ball",
  "turn", "bounce_bowl", "googly_doosra_bowl", "drift_bowl", "topspin_bowl",
];
const SCALARS = ["control", "aggression", "consistency"];

const MIN_COVERAGE = 0.80;   // A4 guard: below this, assume the pipeline broke again.

export const id = "03-METRICS";
export const title = "Metric schema, coverage & badges";

export async function run(ctx) {
  const s = new Suite(id, title);
  const { players, EngineUtils } = ctx;
  const { getAuctionBadges, getMetricSafe, isSpinBowler } = EngineUtils;

  // ── A4 REGRESSION GUARD ────────────────────────────────────────────────────
  // Split squad vs free agents: a squad player without metrics is on screen
  // every match and plays like a generic bracket-default, which matters far
  // more than an unsigned fringe player in the pool.
  const withMetrics = players.filter(p => p.metrics);
  const squadPlayers = players.filter(p => p.__team);
  const squadCovered = squadPlayers.filter(p => p.metrics).length;
  s.expectRange("metrics-coverage-squad", squadCovered / squadPlayers.length, MIN_COVERAGE, 1,
    `metrics present on ${squadCovered}/${squadPlayers.length} squad players`);

  const pool = players.filter(p => !p.__team);
  s.expectRange("metrics-coverage-pool", pool.filter(p => p.metrics).length / pool.length, 0.5, 1,
    `metrics present on ${pool.filter(p => p.metrics).length}/${pool.length} free agents`, { soft: true });

  s.ok("metrics-coverage-total", `${withMetrics.length}/${players.length} players overall`);

  // The exact A4 failure mode: metrics landing in imageUrl.
  const leaked = players
    .filter(p => p.imageUrl && typeof p.imageUrl === "object")
    .map(p => ({ name: p.name, why: "imageUrl holds an object — P() argument order has shifted (A4)" }));
  s.expectNone("no-metrics-in-imageUrl", leaked,
    n => n ? `${n} player(s) have metrics leaking into imageUrl (A4 regression)` : "P() argument order intact (A4 guard)");

  // ── Schema ─────────────────────────────────────────────────────────────────
  const shape = [], range = [];
  for (const p of withMetrics) {
    const m = p.metrics;
    for (const [grp, fields] of Object.entries(BAT_GROUPS)) {
      if (!m[grp]) { shape.push({ name: p.name, why: `missing metrics.${grp}` }); continue; }
      for (const f of fields) {
        const v = m[grp][f];
        if (v === undefined) shape.push({ name: p.name, why: `missing ${grp}.${f}` });
        else if (!Number.isInteger(v) || v < 1 || v > 10) range.push({ name: p.name, why: `${grp}.${f} = ${v}` });
      }
    }
    if (!m.bowling) shape.push({ name: p.name, why: "missing metrics.bowling" });
    else for (const f of BOWL_FIELDS) {
      const v = m.bowling[f];
      if (v === undefined) shape.push({ name: p.name, why: `missing bowling.${f}` });
      else if (!Number.isInteger(v) || v < 1 || v > 10) range.push({ name: p.name, why: `bowling.${f} = ${v}` });
    }
    for (const f of SCALARS) {
      const v = m[f];
      if (v === undefined) continue;                 // scalars are optional in the cache
      if (!Number.isInteger(v) || v < 1 || v > 10) range.push({ name: p.name, why: `${f} = ${v}` });
    }
  }
  s.expectNone("metric-schema", shape, n => n ? `${n} metric field(s) missing from the schema` : "all metric groups/fields present");
  s.expectNone("metric-range", range, n => n ? `${n} metric value(s) outside 1–10` : "every metric value is an integer 1–10");

  // ── getMetricSafe never returns null ───────────────────────────────────────
  const unsafe = [];
  for (const p of players.slice(0, 60)) {
    for (const path of ["bowling.yorker", "pace_vs.swing", "spin_vs.turn", "control"]) {
      const v = getMetricSafe(p, path);
      if (!Number.isFinite(v)) unsafe.push({ name: p.name, why: `getMetricSafe("${path}") → ${v}` });
    }
  }
  s.expectNone("getMetricSafe-total", unsafe,
    n => n ? `${n} getMetricSafe call(s) returned a non-number` : "getMetricSafe always returns a number");

  // ── Badges are role-filtered (B2 / context.md 7.3.5) ────────────────────────
  const BAT_LABEL = /^vs /;      // batting metric labels all start "vs …"
  const badgeIssues = [];
  for (const p of withMetrics) {
    const b = getAuctionBadges(p);
    if (!b) { badgeIssues.push({ name: p.name, why: "has metrics but getAuctionBadges returned null" }); continue; }
    if (b.strengths.length !== 2 || b.weaknesses.length !== 2)
      badgeIssues.push({ name: p.name, why: `expected 2+2 badges, got ${b.strengths.length}+${b.weaknesses.length}` });
    const labels = [...b.strengths, ...b.weaknesses].map(x => x.label);
    if (p.role === "BOWL" && labels.some(l => BAT_LABEL.test(l)))
      badgeIssues.push({ name: p.name, why: `BOWL showing a batting badge (${labels.filter(l => BAT_LABEL.test(l)).join(", ")})` });
    if ((p.role === "BAT" || p.role === "WK") && labels.some(l => !BAT_LABEL.test(l)))
      badgeIssues.push({ name: p.name, why: `${p.role} showing a bowling badge (${labels.filter(l => !BAT_LABEL.test(l)).join(", ")})` });
    if (b.strengths[0].value < b.weaknesses[0].value)
      badgeIssues.push({ name: p.name, why: "best strength scores below the worst weakness — sort is inverted" });
  }
  s.expectNone("badge-role-filter", badgeIssues,
    n => n ? `${n} badge problem(s)` : `badges are 2+2 and role-filtered for all ${withMetrics.length} rated players`);

  // Null-metric players must return null so the UI shows "Limited data" (Q3),
  // never fabricated bracket defaults.
  const fabricated = players.filter(p => !p.metrics && getAuctionBadges(p) !== null)
    .map(p => ({ name: p.name, why: "no metrics but badges were generated (Q3 says show 'Limited data')" }));
  s.expectNone("no-fabricated-badges", fabricated,
    n => n ? `${n} player(s) get fabricated badges` : "players without metrics correctly return null badges");

  // ── Bowl-style signal (feeds the FA/SP auction split) ───────────────────────
  const bowlers = players.filter(p => p.role === "BOWL" || p.role === "AR");
  const flat = p => {
    const b = p.metrics?.bowling;
    if (!b) return true;
    const v = BOWL_FIELDS.map(f => b[f]);
    return v.every(x => x === v[0]);
  };
  const noSignal = bowlers.filter(flat).map(p => ({ name: p.name, why: "no bowling metrics or a flat archetype profile" }));
  s.expectNone("bowl-style-signal", noSignal,
    n => n ? `${n}/${bowlers.length} bowlers carry no spin-vs-pace signal — they all default to PACE in the FA/SP set split. Fix needs a bowlStyle field from the data pipeline (do not hand-patch names, §1.6).`
           : "every bowler has a usable bowl-style signal",
    { soft: true });

  s.ok("spin-classified", `${bowlers.filter(isSpinBowler).length}/${bowlers.length} bowlers classified as spin`);

  return s;
}
