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