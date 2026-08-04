// src/EngineUtils.js
// Shared utilities, auction helpers, and player evaluation tools.
// Imported by both App.jsx (auction logic) and MatchEngine.js (simulation).

// ─── TRAIT HELPER ────────────────────────────────────────────────────────────

export function getTraitLevel(player, traitPrefix) {
  if (!player || !player.traits) return 0;
  const trait = player.traits.find(t => t.startsWith(traitPrefix));
  if (!trait) return 0;
  return parseInt(trait.split('_').pop(), 10) || 0;
}

// ─── MATCH CONDITIONS ─────────────────────────────────────────────────────────

export function generateMatchConditions() {
  const r = Math.random();
  if (r < 0.50) return 'Clear';
  if (r < 0.78) return 'Overcast';
  return 'Heavy Dew';
}

// ─── AUCTION PRICING ──────────────────────────────────────────────────────────

export const getAuctionBasePrice = (player) => {
  if (!player) return 0.5;
  return player.projectedSalary > player.salary
    ? player.projectedSalary * 0.5
    : player.basePrice;
};

// ─── AUCTION SETS ─────────────────────────────────────────────────────────────

// C9: real IPL auction set structure (ESPNcricinfo / myKhel, Nov 2025 auction):
//   Marquee Set 1 (6) → Marquee Set 2 (6)
//   → capped by role: Batters → All-rounders → Wicket-keepers → Fast bowlers → Spinners
//   → uncapped by role (same order)
//   → round-2 sets (BA2, AL2 …) → accelerated round (handled in App.jsx, C5).
// NOTE: overseas is NOT a set dimension. The old OB1/OW1/OA1/OP1/OS1 sets were
// invented — in the real auction overseas players sit inside the capped sets.
export const MARQUEE_SET_SIZE = 6;
export const MAX_PER_SET = 10;

export const AUCTION_SETS = [
  { id: "M1",   name: "Marquee Set 1" },
  { id: "M2",   name: "Marquee Set 2" },
  { id: "BA1",  name: "Capped Batters" },
  { id: "AL1",  name: "Capped All-Rounders" },
  { id: "WK1",  name: "Capped Wicket-Keepers" },
  { id: "FA1",  name: "Capped Fast Bowlers" },
  { id: "SP1",  name: "Capped Spinners" },
  { id: "UBA1", name: "Uncapped Batters" },
  { id: "UAL1", name: "Uncapped All-Rounders" },
  { id: "UWK1", name: "Uncapped Wicket-Keepers" },
  { id: "UFA1", name: "Uncapped Fast Bowlers" },
  { id: "USP1", name: "Uncapped Spinners" },
];

export const SET_ORDER = AUCTION_SETS.map(s => s.id);

/**
 * Display name for a set id, including overflow rounds ("BA2" → "Capped
 * Batters — Round 2"). Used by the auction UI so round-2 sets don't render as
 * a bare code.
 */
export function setDisplayName(setId) {
  if (!setId) return "Auction";
  const entry = AUCTION_SETS.find(s => s.id === setId);
  if (entry) return entry.name;
  const key   = setId.replace(/\d+$/, "");
  const round = parseInt(setId.replace(/^\D+/, ""), 10) || 1;
  const base  = AUCTION_SETS.find(s => s.id === key + "1");
  return base ? `${base.name} — Round ${round}` : setId;
}

// Traits that imply the player bowls pace. SLOW_CUTTER_SPECIALIST is a slower-
// ball cutter and CONTAINER is style-neutral — the old set logic read both as
// "spin", which is why pacers kept landing in the spinners' set.
const PACE_TRAITS = ["SWING_PRODIGY", "YORKER_MACHINIST", "SHORT_BALL_SPECIALIST",
                     "SLOW_CUTTER_SPECIALIST"];

/**
 * Spin or pace? Used to split bowlers into the FA (fast) and SP (spin) sets.
 *
 * ⚠ DATA GAP: there is no `bowlStyle` field in Data.js, so this is inferred.
 * Of 202 bowlers/ARs, 47 have no bowling metrics and a further 94 have flat
 * archetype-default profiles (every metric identical) — i.e. ~141 carry no
 * bowl-style signal at all and fall through to the weak trait hints below.
 * Genuine spinners with flat profiles (Akeal Hosein, Sai Kishore) will be filed
 * as pacers until the pipeline provides bowlStyle. Do NOT hand-patch names here
 * (context.md §1.6) — fix it at the data source.
 *
 * Signal priority:
 *  1. player.bowlStyle, if the pipeline ever fills it — always wins.
 *  2. metrics.bowling.turn. The pipeline stamps `turn: 1` on pacers and gives
 *     genuine spinners 7+. The OTHER spin metrics are useless as discriminators
 *     (Bumrah is googly_doosra_bowl 8) — only `turn` separates the two.
 *  3. trait hints.
 */
export function isSpinBowler(player) {
  if (player?.bowlStyle) {
    return /spin|orthodox|break|googly|chinaman|slow/i.test(player.bowlStyle);
  }

  const b = player?.metrics?.bowling;
  if (b) {
    const turn = b.turn ?? 0;
    if (turn === 1) return false;                     // explicit "cannot turn it" stamp
    const paceMax = Math.max(b.swing ?? 0, b.bouncer ?? 0, b.yorker ?? 0, b.slower_ball ?? 0);
    if (turn >= 7 && turn >= paceMax) return true;    // genuine turn
    // Anything else is a flat archetype profile — no signal, fall through.
  }

  const traits = player?.traits || [];
  if (traits.some(t => t.startsWith("MYSTERY_WEAPON"))) return true;
  if (traits.some(t => PACE_TRAITS.some(pt => t.startsWith(pt)))) return false;
  return false;                                       // default: pace
}

/**
 * Role set for one player (capped/uncapped × role). Marquee is NOT decided here
 * — it is pool-relative (top 12 by rating) and lives in assignAuctionSets.
 *
 * Capped/uncapped proxy: we have no "has played international cricket" flag, so
 * we use the base-price tiers from context.md §1.3 (₹2.00Cr capped vs
 * ₹0.75/₹0.30Cr uncapped). Overseas players are treated as capped — uncapped
 * overseas players effectively don't exist in the IPL auction.
 */
export const getDynamicSetCategory = (player) => {
  const isUncapped = !player.overseas
    && (player.basePrice || 0) < 1.0
    && (player.rating || 0) < 80;
  const pre = isUncapped ? "U" : "";

  if (player.role === "WK")   return pre + "WK1";
  if (player.role === "AR")   return pre + "AL1";
  if (player.role === "BOWL") return pre + (isSpinBowler(player) ? "SP1" : "FA1");
  return pre + "BA1";  // BAT
};

// Sort key for a set id: which round it belongs to, and its position in
// SET_ORDER. Marquee is always round 1 — "M2" is the real Marquee Set 2, not an
// overflow round of M1, so it must not be parsed as round 2.
function setRank(setId) {
  if (setId === "M1") return { round: 1, idx: 0 };
  if (setId === "M2") return { round: 1, idx: 1 };
  const key = setId.replace(/\d+$/, "");
  const idx = SET_ORDER.indexOf(key + "1");
  return {
    round: parseInt(setId.replace(/^\D+/, ""), 10) || 1,
    idx: idx === -1 ? 99 : idx,
  };
}

export function compareBySet(a, b) {
  const ra = setRank(a.setCategory || ""), rb = setRank(b.setCategory || "");
  if (ra.round !== rb.round) return ra.round - rb.round;   // all round-1 sets, then round-2 …
  if (ra.idx !== rb.idx)     return ra.idx - rb.idx;
  return (b.rating || 60) - (a.rating || 60);              // within a set: best first
}

/**
 * Assign every player in the auction pool to a set, then order the pool for
 * bidding. Mutates and returns `pool`.
 *
 * opts.noMarquee — C6a: mini auctions run no marquee lots, so the top players
 * fall into their capped role set instead.
 */
export function assignAuctionSets(pool, opts = {}) {
  // ── Marquee: the 12 highest-rated players in the pool, split into two sets of
  // six. Pool-relative by design — for a mega auction the pool IS the released
  // players, so this is "highest rated among the released" (context.md 7.7).
  const marquee = new Map();
  if (!opts.noMarquee) {
    [...pool]
      .sort((a, b) => (b.rating || 60) - (a.rating || 60)
                   || (b.projectedSalary || b.salary || 0) - (a.projectedSalary || a.salary || 0))
      .slice(0, MARQUEE_SET_SIZE * 2)
      .forEach((p, i) => marquee.set(p.id, i < MARQUEE_SET_SIZE ? "M1" : "M2"));
  }

  pool.forEach(p => { p.setCategory = marquee.get(p.id) || getDynamicSetCategory(p); });

  // ── 10-per-set cap with round overflow (BA1 → BA2 → BA3). Walk in rating
  // order so the best players stay in round 1. Marquee sets are fixed-size by
  // construction and are never bumped (M1 → M2 would collide with Marquee Set 2).
  const counts = {};
  [...pool]
    .sort((a, b) => (b.rating || 60) - (a.rating || 60))
    .forEach(p => {
      if (marquee.has(p.id)) return;
      const key = p.setCategory.replace(/\d+$/, "");
      counts[key] = (counts[key] || 0) + 1;
      p.setCategory = key + (Math.floor((counts[key] - 1) / MAX_PER_SET) + 1);
    });

  pool.sort(compareBySet);
  return pool;
}

// ─── CAMPAIGN HELPERS ─────────────────────────────────────────────────────────

export function computeFormMultiplier(results) {
  if (!results?.length) return 1.0;
  const last3 = results.slice(-3);
  const wins = last3.filter(r => r === 'won').length;
  if (wins >= 3) return 1.10;
  if (wins === 2) return 1.05;
  if (wins === 0) return 0.90;
  return 1.0;
}

// ─── METRIC HELPERS ───────────────────────────────────────────────────────────

/**
 * Get a specific metric value from a player using a dotted path.
 * Returns null if the player has no metrics (fringe/unlisted players).
 * Returns the bracket default if the path exists but value is undefined.
 *
 * Examples:
 *   getMetric(bumrah, "bowling.yorker")    → 10
 *   getMetric(rohit,  "pace_vs.swing")     → 4
 *   getMetric(player, "control")           → 7
 *   getMetric(fringe, "bowling.swing")     → null  (no metrics object)
 */
export function getMetric(player, path) {
  if (!player?.metrics) return null;
  const parts = path.split('.');
  let obj = player.metrics;
  for (const p of parts) {
    if (obj === null || obj === undefined) return null;
    obj = obj[p];
  }
  return obj ?? null;
}

/**
 * Get the bracket default value for a player with no individual metric.
 * Used as fallback when getMetric returns null.
 */
export function getMetricDefault(player) {
  const r = player?.rating ?? 65;
  if (r >= 91) return 8;
  if (r >= 87) return 7;
  if (r >= 80) return 6;
  if (r >= 70) return 5;
  return 4;
}

/**
 * Get a metric value with automatic fallback to bracket default.
 * Never returns null — safe to use directly in arithmetic.
 *
 * Example:
 *   getMetricSafe(bumrah, "bowling.yorker")  → 10
 *   getMetricSafe(fringe, "bowling.yorker")  → 5  (rating-based default)
 */
export function getMetricSafe(player, path) {
  const val = getMetric(player, path);
  return val !== null ? val : getMetricDefault(player);
}

/**
 * Get auction display badges for a player.
 * Returns { strengths: [{label, value}], weaknesses: [{label, value}] } — the
 * best-2 and worst-2 of the player's role-relevant metrics — or null if the
 * player has no metrics (caller shows a "Limited data" pill).
 *
 * Role filter (B2 / context.md Part 7.3.5): BAT & WK → the 10 batting metrics
 * (how they play pace + spin); BOWL → the 10 bowling metrics; AR → all 20.
 * Applies to EVERY rated player, not just 80+ (Q2: metric badges for everyone).
 */
const BAT_METRIC_LABELS = {
  "pace_vs.swing": "vs Swing", "pace_vs.bouncer": "vs Bounce",
  "pace_vs.line_and_length": "vs Line&Len", "pace_vs.yorker": "vs Yorkers",
  "pace_vs.slower_ball": "vs Slower Ball", "spin_vs.turn": "vs Turn",
  "spin_vs.bounce": "vs Spin Bounce", "spin_vs.googly_doosra": "vs Googly",
  "spin_vs.drift": "vs Drift", "spin_vs.topspin": "vs Topspin",
};
const BOWL_METRIC_LABELS = {
  "bowling.swing": "Swing", "bowling.bouncer": "Bouncer", "bowling.yorker": "Yorker",
  "bowling.line_and_length": "Line&Len", "bowling.slower_ball": "Slower Ball",
  "bowling.turn": "Turn", "bowling.bounce_bowl": "Bounce",
  "bowling.googly_doosra_bowl": "Googly", "bowling.drift_bowl": "Drift",
  "bowling.topspin_bowl": "Topspin",
};
function collectRoleMetrics(m, role) {
  const out = [];
  const pull = (labels) => {
    for (const key in labels) {
      const [grp, field] = key.split(".");
      const v = m?.[grp]?.[field];
      if (typeof v === "number") out.push({ label: labels[key], value: v });
    }
  };
  if (role === "BOWL") pull(BOWL_METRIC_LABELS);
  else if (role === "AR") { pull(BAT_METRIC_LABELS); pull(BOWL_METRIC_LABELS); }
  else pull(BAT_METRIC_LABELS); // BAT, WK
  return out;
}
export function getAuctionBadges(player) {
  const m = player?.metrics;
  if (!m) return null;                       // fringe/null-metrics → "Limited data" pill
  const entries = collectRoleMetrics(m, player.role);
  if (entries.length < 2) return null;
  const sorted = [...entries].sort((a, b) => b.value - a.value);
  return {
    strengths:  sorted.slice(0, 2),
    weaknesses: sorted.slice(-2).reverse(), // worst first
  };
}

// ─── MATCHUP SCORING (relocated from MatchComponents.jsx) ─────────────────────
// Moved here — not duplicated — from MatchComponents.jsx's MatchupPlanner, per
// the tactics-automation task (STATUS.md Phase 0 §2). This is genuinely a pure
// helper (a function of player metrics/traits, no component state), so per
// file ownership it belongs here, not in a UI file. MatchComponents.jsx now
// imports these instead of defining local copies — used by (a) the read-only
// "their attack vs our batting" scouting column that survives the removal of
// the manual assignment UI, and (b) selectAutoBowler below, which replaces
// that manual assignment with automated in-match selection.

// Batter defence metric → { instruction type, the bowling metric that exploits
// it, display label }. Metric-based — see STATUS.md §2 for why this is a
// different (and separate, intentionally not merged) taxonomy from
// TRAIT_COUNTERS below.
export const WEAKNESS_MAP = {
  'pace_vs.swing':           { type: 'pace',       bowlMetric: 'bowling.swing',              label: 'Swing' },
  'pace_vs.bouncer':         { type: 'short_ball', bowlMetric: 'bowling.bouncer',            label: 'Short ball' },
  'pace_vs.line_and_length': { type: 'container',  bowlMetric: 'bowling.line_and_length',    label: 'Line & length' },
  'pace_vs.yorker':          { type: 'yorker',     bowlMetric: 'bowling.yorker',             label: 'Yorkers' },
  'pace_vs.slower_ball':     { type: 'pace',       bowlMetric: 'bowling.slower_ball',        label: 'Slower balls' },
  'spin_vs.turn':            { type: 'spin',       bowlMetric: 'bowling.turn',               label: 'Turn' },
  'spin_vs.bounce':          { type: 'spin',       bowlMetric: 'bowling.bounce_bowl',        label: 'Spin bounce' },
  'spin_vs.googly_doosra':   { type: 'spin',       bowlMetric: 'bowling.googly_doosra_bowl', label: 'Googly / doosra' },
  'spin_vs.drift':           { type: 'spin',       bowlMetric: 'bowling.drift_bowl',         label: 'Drift' },
  'spin_vs.topspin':         { type: 'spin',       bowlMetric: 'bowling.topspin_bowl',       label: 'Topspin' },
};

/** A batter's single biggest weakness (lowest defence metric). */
export function weakestDefence(batter) {
  let worst = null;
  for (const key in WEAKNESS_MAP) {
    const v = getMetricSafe(batter, key);
    if (worst === null || v < worst.value) worst = { key, value: v, ...WEAKNESS_MAP[key] };
  }
  return worst;
}

/** Rank a set of bowlers for exploiting a given weakness (highest matching bowling metric first). */
export function bowlersFor(weakness, bowlers) {
  return [...(bowlers || [])]
    .map(b => ({ bowler: b, value: getMetricSafe(b, weakness.bowlMetric) }))
    .sort((a, b) => b.value - a.value);
}

// Trait → { counter trait, display tip }. Trait-based — this is the "opposition
// key threats" taxonomy already shown on the tactics screen's opposition
// sidebar (STATUS.md Flag A). Entries with counter:null (SPIN_BASH/PACE_BASH)
// are "avoid bowling that type" advice, not a specific-player counter — there
// is no XI member who fixes this by being in the squad, only a pitch that
// makes that type of bowling unavoidable. getSquadCoverage below surfaces
// these only when the venue actually amplifies them (spinMod/paceMod > 1.05),
// since otherwise "the plan is just don't bowl X at them" isn't worth a line.
export const TRAIT_COUNTERS = {
  SHORT_BALL_VULNERABLE: { counter: 'SHORT_BALL_SPECIALIST', tip: 'Bowl short — exploits this weakness' },
  SPIN_BASH:             { counter: null,                     tip: 'Avoid spin — batter dominates spinners' },
  PACE_BASH:             { counter: null,                     tip: 'Avoid pace — batter dominates pacers' },
  ANCHOR:                { counter: 'MYSTERY_WEAPON',         tip: 'Use mystery weapon — unsettles anchors' },
  PP_EXPLOSIVE:          { counter: 'SWING_PRODIGY',          tip: 'New ball swing in PP — limits explosiveness' },
  DEATH_FINISHER:        { counter: 'YORKER_MACHINIST',       tip: 'Yorkers at death — neutralises finisher' },
  CAMEO_SPECIALIST:      { counter: 'CONTAINER',              tip: 'Container bowler — dries up quick cameos' },
};

// ─── AUTOMATED BOWLER SELECTION (tactics automation) ───────────────────────────
// Replaces the manual per-over "assign bowler to batter" UI (MatchupPlanner's
// left column, removed from MatchComponents.jsx) — in-match bowling changes
// are now fully automated. See STATUS.md for the Phase 0 audit this was built
// against, and its Flag resolutions for the design decisions baked in here.

/**
 * Match phase for a given over. `overNum` is 0-indexed, matching the existing
 * simulateInningsCore loop convention (`for (let over = 0; over < 20; over++)`
 * — over 0 is the first over of the innings). This is a same-behavior
 * extraction of the ternary that was previously inlined at the pickBowler
 * call site (`over < 6 ? 'POWERPLAY' : over >= 16 ? 'DEATH' : 'MIDDLE'`).
 */
export function getPhaseForOver(overNum) {
  if (overNum < 6)   return 'POWERPLAY';
  if (overNum >= 16) return 'DEATH';
  return 'MIDDLE';
}

/**
 * Score how well-suited a bowler is to a match phase, using their metric
 * profile. Relocated from MatchEngine.js's old pickBowler (2026-07-29,
 * tactics automation) — selectAutoBowler needs it as a phase-fit tiebreak
 * (design decision made after Flag A–F: pure matchup-scoring alone could pick
 * a phase-inappropriate bowler, e.g. a death specialist in the powerplay,
 * whenever the matchup math favoured it). Same body as before; only the
 * location and export changed.
 */
export function phaseSuitabilityScore(bowler, phase) {
  const isSpin = bowler.traits?.some(t =>
    t.startsWith('SPIN') || t.startsWith('MYSTERY_WEAPON') || t.startsWith('SLOW_CUTTER') || t.startsWith('CONTAINER'));
  if (phase === 'POWERPLAY') {
    return isSpin
      ? getMetricSafe(bowler, 'bowling.turn') * 0.6 // spin less preferred in PP, still possible
      : Math.max(getMetricSafe(bowler, 'bowling.swing'), getMetricSafe(bowler, 'bowling.bouncer'));
  }
  if (phase === 'DEATH') {
    return isSpin
      ? getMetricSafe(bowler, 'bowling.turn') * 0.5 // spin weakest preference at death
      : Math.max(getMetricSafe(bowler, 'bowling.yorker'), getMetricSafe(bowler, 'bowling.bouncer'));
  }
  // MIDDLE — spin and containment both valued
  return isSpin
    ? getMetricSafe(bowler, 'bowling.turn')
    : Math.max(getMetricSafe(bowler, 'bowling.line_and_length'), getMetricSafe(bowler, 'bowling.slower_ball'));
}

/**
 * Eligibility for one bowler on one specific over: the 4-overs-per-bowler cap,
 * plus no bowling consecutive overs. Per STATUS.md Flag F, no-consecutive-overs
 * is NEW behavior in the general selection path — the old pickBowler only
 * enforced it inside the (now-removed) manual matchup-assignment special case.
 *
 * Does NOT check role/PART_TIME_SNIPER eligibility (bowling-capable at all) —
 * that's the pre-existing, separate isEligibleBowler check in MatchEngine.js;
 * the caller filters to bowling-capable players before this.
 *
 * @param bowlerId
 * @param lastOverBowlerId  id of whoever bowled the immediately preceding
 *                          over, or null before the innings' first over
 * @param oversUsed         { [bowlerId]: overs already bowled this innings }
 */
export function canBowlerBowlOver(bowlerId, lastOverBowlerId, oversUsed) {
  if (bowlerId === lastOverBowlerId) return false;
  if ((oversUsed[bowlerId] || 0) >= 4) return false;
  return true;
}

/**
 * How often the automated selection picks the statistically-best bowler for
 * the over vs. settles for the next-best eligible one. Placeholder values —
 * tune once real matches have been played against them.
 *
 * Every player defaults to "developing" until a real captaincy rating exists
 * (STATUS.md's Data model additions note — no player currently carries a
 * captainTier field in Data.js; callers should read
 * `player.captainTier || 'developing'`). Do NOT hand-assign "proven" to
 * specific named players here or anywhere else without a cited source — that
 * is a pipeline decision, not something to fabricate in-app (context.md §1.6).
 */
export const CAPTAIN_ACCURACY = { proven: 0.92, developing: 0.72 };

/**
 * Automated bowler selection for one over. Ranks eligible bowlers using the
 * same matchup-scoring logic that powered the removed manual "Assign"
 * suggestion (weakestDefence + bowlersFor, above): find the striker's biggest
 * metric gap, then rank the bowling attack against it. Bowlers tied on that
 * matchup value (common — metrics are 1–10 integers) are then ordered by
 * phase-fit (phaseSuitabilityScore), so a death specialist doesn't get pulled
 * into the powerplay purely because of a striker-specific coincidence — a
 * design decision made after the four original flags, not part of the
 * original prompt's spec (see STATUS.md). captainTier then decides whether
 * the resulting top pick actually comes on, or whether selection settles for
 * the next-ranked eligible option instead — this is what makes captaincy
 * matter, without making bowler choice deterministic.
 *
 * Returns null if no bowler is eligible this over (4-over cap / consecutive-
 * over rule exhausts the pool) — the caller is responsible for a final
 * fallback, mirroring the old pickBowler's `if (!pool.length) return
 * bowlers[0]` at the call site (MatchEngine.js), since "there is truly no one
 * left to bowl" needs a match-level decision this function shouldn't make.
 *
 * @param overNum          0-indexed over number (see getPhaseForOver)
 * @param availableBowlers bowlers already filtered for role/PART_TIME_SNIPER
 *                         eligibility by the caller (isEligibleBowler)
 * @param striker          the batter on strike — needs .metrics for
 *                          weakestDefence (STATUS.md Flag naming: the prompt
 *                          named this `strikerTraits`, but the real scoring
 *                          logic found in Phase 0 is metric-based, not
 *                          trait-based, so it needs the whole player object)
 * @param captainTier      'proven' | 'developing' — the fielding team's captain
 * @param lastOverBowlerId id of whoever bowled the previous over, or null
 * @param oversUsed        { [bowlerId]: overs already bowled this innings }
 */
export function selectAutoBowler({ overNum, availableBowlers, striker, captainTier, lastOverBowlerId, oversUsed }) {
  const eligible = (availableBowlers || []).filter(b => canBowlerBowlOver(b.id, lastOverBowlerId, oversUsed));
  if (!eligible.length) return null;

  const phase    = getPhaseForOver(overNum ?? 0);
  const weakness = striker ? weakestDefence(striker) : null;
  const ranked   = weakness ? bowlersFor(weakness, eligible) : null;

  // No exploitable weakness found (shouldn't happen in practice — every
  // batter has a lowest metric — but stay defensive): fall back to
  // fewest-overs-bowled with a phase-fit tiebreak.
  if (!ranked || !ranked.length) {
    const min   = Math.min(...eligible.map(b => oversUsed[b.id] || 0));
    const least = eligible.filter(b => (oversUsed[b.id] || 0) === min);
    return least.sort((a, b) => phaseSuitabilityScore(b, phase) - phaseSuitabilityScore(a, phase))[0];
  }

  // Phase-fit tiebreak among bowlers tied on matchup value.
  const topValue = ranked[0].value;
  const topTier  = ranked.filter(r => r.value === topValue)
    .sort((a, b) => phaseSuitabilityScore(b.bowler, phase) - phaseSuitabilityScore(a.bowler, phase));
  const reranked = [...topTier, ...ranked.filter(r => r.value !== topValue)];

  const accuracy = CAPTAIN_ACCURACY[captainTier] ?? CAPTAIN_ACCURACY.developing;
  const pickTop  = Math.random() < accuracy;
  const chosen   = pickTop ? reranked[0] : (reranked[1] || reranked[0]);
  return chosen.bowler;
}

// Which phase a threat trait inherently belongs to — used to drop implausible
// pairings (a #5/#6 batter's powerplay-swing "exposure" isn't a real concern;
// a top-order batter's death-finishing gap isn't either). ANY = the threat is
// about bowling TYPE (spin/pace), not timing, so it applies regardless of
// when the batter comes in.
const THREAT_PHASE = {
  PP_EXPLOSIVE:           'POWERPLAY',
  ANCHOR:                 'MIDDLE',
  DEATH_FINISHER:         'DEATH',
  CAMEO_SPECIALIST:       'DEATH',
  SHORT_BALL_VULNERABLE:  'ANY',
  SPIN_BASH:              'ANY',
  PACE_BASH:              'ANY',
};

/**
 * Which threat phases are plausible for a batter at this position in the
 * order. Approximate on purpose — there is no tracked "opposition batting
 * order" in this app (see STATUS.md's Opposition XI mismatch finding), only
 * their squad list. `idx` is the position within oppXI as passed to
 * getSquadCoverage — see that function's doc for why that must be the
 * engine-consistent array-order top 11, not a rating-sorted list.
 */
function plausiblePhasesForPosition(idx) {
  if (idx <= 2) return new Set(['POWERPLAY', 'MIDDLE', 'ANY']);   // openers / first drop
  if (idx <= 6) return new Set(['MIDDLE', 'DEATH', 'ANY']);       // middle order
  return new Set(['DEATH', 'ANY']);                                // finishers / tail
}

/**
 * Squad-level coverage summary against an opponent's known threats, for the
 * pre-match Playing XI screen. Per STATUS.md Flag A, "key threats" =
 * TRAIT_COUNTERS — the same taxonomy already shown on the tactics screen's
 * opposition sidebar, so this panel and that sidebar agree rather than
 * introducing a fourth threat model on top of the three Phase 0 already found.
 *
 * Redesigned 2026-07-30 after user feedback that the first version was
 * noisy and misleading: it flagged threats regardless of when in the innings
 * they'd matter (a #5 batter's powerplay-swing gap isn't real), scanned the
 * opponent's whole ~25-man squad instead of their actual top 11, and reused
 * one strong all-rounder as "the counter" for every unrelated threat with no
 * signal that a bowler can't be in two phases at once. Three changes:
 *
 *  1. Only the opponent's top 11, in ARRAY order — not oppSquad.sort(rating).
 *     Array order is what simulateFullMatch actually slices for the match
 *     (oppSq.slice(0,11) in MatchEngine.js), so this stays consistent with
 *     what will really happen, and position within that order is the batting-
 *     order proxy used for phase plausibility (see plausiblePhasesForPosition
 *     — this is a heuristic, not real tracked batting-order data).
 *  2. Each threat is tagged with its inherent phase (THREAT_PHASE) and
 *     dropped if implausible for that batter's position band.
 *  3. `stretched`: if the same XI player is the ONLY counter for threats in
 *     two different real phases, that's flagged rather than hidden — they
 *     can't bowl the powerplay and the death. Selection stays fully
 *     automated (selectAutoBowler decides in-match); this only surfaces the
 *     tension so it's visible pre-match, per the user's explicit choice not
 *     to add a manual phase-assignment board (that was tried once already —
 *     see the tactics-automation prompt — and discarded as not a real
 *     decision; a pure warning keeps automation intact).
 *  4. SPIN_BASH/PACE_BASH threats get a venue note when the pitch amplifies
 *     them (spinMod/paceMod > 1.05) and the XI has no counter — reuses the
 *     venue mods already in VENUES/MatchEngine, not a new pitch model.
 *
 * @param playingXI  array of the user's selected Playing XI players
 * @param oppXI      the opponent's top 11 in array order (NOT rating-sorted —
 *                   pass allSquads[opponent].slice(0,11), matching what the
 *                   engine will actually simulate; the sidebar's rating-sorted
 *                   list is fine for browsing but wrong here)
 * @param venue      optional venue object ({ paceMod, spinMod, parScore, ... })
 * @returns {
 *   threats:   [{ threatId, phase, status:'covered'|'exposed', reason, counterer }],
 *   stretched: [{ name, phases: string[] }],
 * }
 */
export function getSquadCoverage(playingXI, oppXI, venue) {
  const xi  = playingXI || [];
  const top = (oppXI || []).slice(0, 11);
  const v   = venue || {};
  const threats = [];
  const counterUsage = {}; // counterer id -> { name, phases: Set }

  top.forEach((opp, idx) => {
    if (!opp) return;
    const plausible = plausiblePhasesForPosition(idx);
    for (const [trait, info] of Object.entries(TRAIT_COUNTERS)) {
      if (getTraitLevel(opp, trait) <= 0) continue;
      const phase = THREAT_PHASE[trait] || 'ANY';
      if (phase !== 'ANY' && !plausible.has(phase)) continue; // implausible for this batting slot

      if (!info.counter) {
        // SPIN_BASH / PACE_BASH: no specific-player counter exists — the only
        // lever is bowling less of that type at them. Only worth a line when
        // the pitch makes that type hard to avoid.
        const amplified = (trait === 'SPIN_BASH' && (v.spinMod || 1) > 1.05)
                        || (trait === 'PACE_BASH' && (v.paceMod || 1) > 1.05);
        if (!amplified) continue;
        threats.push({
          threatId: `${opp.id}-${trait}`, phase, status: 'exposed', counterer: null,
          reason: `${opp.name} (${info.tip}) — this pitch favours that bowling type, so it's hard to avoid`,
        });
        continue;
      }

      const counterer = xi.find(p => getTraitLevel(p, info.counter) >= 3);
      if (counterer) {
        (counterUsage[counterer.id] ||= { name: counterer.name, phases: new Set() }).phases.add(phase);
      }
      threats.push({
        threatId: `${opp.id}-${trait}`, phase,
        status:   counterer ? 'covered' : 'exposed',
        counterer: counterer?.id || null,
        reason:   counterer
          ? `${opp.name} (${info.tip}) — countered by ${counterer.name}`
          : `${opp.name} (${info.tip}) — no counter in the XI`,
      });
    }
  });

  const stretched = Object.values(counterUsage)
    .filter(u => u.phases.size > 1 && !u.phases.has('ANY'))
    .map(u => ({ name: u.name, phases: [...u.phases] }));

  return { threats, stretched };
}

/**
 * How much genuine spin vs pace bowling the XI actually has — a separate,
 * squad-level question from per-threat coverage ("do we have enough of each
 * type", not "does someone counter this specific batter"). Reuses
 * isSpinBowler (the same classifier that drives the C9 auction set split).
 */
export function getBowlingMixSummary(playingXI) {
  const bowlers = (playingXI || []).filter(p => p.role === 'BOWL' || p.role === 'AR');
  const spin = bowlers.filter(isSpinBowler);
  const pace = bowlers.filter(p => !isSpinBowler(p));
  const avgRating = list => list.length ? Math.round(list.reduce((s, p) => s + (p.rating || 60), 0) / list.length) : 0;
  return {
    spinCount: spin.length, paceCount: pace.length,
    spinAvgRating: avgRating(spin), paceAvgRating: avgRating(pace),
    spinNames: spin.map(p => p.name), paceNames: pace.map(p => p.name),
  };
}

/**
 * Does the XI's batter/bowler split suit this pitch? A flat, high-scoring
 * pitch rewards batting depth; a genuinely bowler-friendly one rewards an
 * extra specialist. Reuses VENUES' existing parScore/paceMod/spinMod — no new
 * pitch model, and this is a heuristic nudge, not a simulated recommendation.
 */
export function getPitchGuidance(playingXI, venue) {
  const v = venue || { paceMod: 1, spinMod: 1, parScore: 175 };
  const xi = playingXI || [];
  const batters = xi.filter(p => p.role === 'BAT' || p.role === 'WK' || p.role === 'AR').length;
  const bowlers = xi.filter(p => p.role === 'BOWL' || p.role === 'AR').length;
  const isFlat           = (v.parScore || 175) >= 185;
  const isBowlerFriendly = (v.parScore || 175) <= 168;
  const isSpinTrack = (v.spinMod || 1) > 1.05;
  const isPaceTrack = (v.paceMod || 1) > 1.05;

  let pitchLabel = 'Balanced pitch';
  if (isFlat)           pitchLabel = 'Flat, high-scoring pitch';
  else if (isBowlerFriendly) pitchLabel = 'Bowler-friendly pitch';
  if (isSpinTrack) pitchLabel += ' · turns';
  if (isPaceTrack) pitchLabel += ' · seams';

  let suggestion = null;
  if (isFlat && batters < 6) {
    suggestion = `Flat pitch (par ${v.parScore || 175}) — an extra batter for depth may pay off more than a 5th/6th bowling option here.`;
  } else if (isBowlerFriendly && bowlers < 6) {
    suggestion = `Bowler-friendly pitch (par ${v.parScore || 175}) — an extra bowling option could restrict better than an extra batter.`;
  }

  return { pitchLabel, isSpinTrack, isPaceTrack, batters, bowlers, suggestion };
}