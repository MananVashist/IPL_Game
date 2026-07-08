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

export const AUCTION_SETS = [
  { id: "M1",  name: "Marquee Elite (₹15Cr+)" },
  { id: "M2",  name: "Marquee Premium (₹10-15Cr)" },
  { id: "CB1", name: "Capped Batters" },
  { id: "CW1", name: "Capped Wicket-Keepers" },
  { id: "CA1", name: "Capped All-Rounders" },
  { id: "CP1", name: "Capped Pace Bowlers" },
  { id: "CS1", name: "Capped Spin Bowlers" },
  { id: "OB1", name: "Overseas Batters" },
  { id: "OW1", name: "Overseas Wicket-Keepers" },
  { id: "OA1", name: "Overseas All-Rounders" },
  { id: "OP1", name: "Overseas Pace Bowlers" },
  { id: "OS1", name: "Overseas Spin Bowlers" },
  { id: "UB1", name: "Uncapped Batters" },
  { id: "UW1", name: "Uncapped Wicket-Keepers" },
  { id: "UA1", name: "Uncapped All-Rounders" },
  { id: "UP1", name: "Uncapped Pace Bowlers" },
  { id: "US1", name: "Uncapped Spin Bowlers" },
  // Legacy IDs from Data.js setCat field
  { id: "BA1", name: "Capped Batters" },
  { id: "AR1", name: "Capped All-Rounders" },
  { id: "WK1", name: "Capped Wicket-Keepers" },
  { id: "FA1", name: "Capped Pace Bowlers" },
  { id: "SP1", name: "Capped Spin Bowlers" },
];

export const getDynamicSetCategory = (player, opts = {}) => {
  // M1: Genuine marquee — salary ₹15Cr+ or elite rating 91+
  // M2: Premium — salary ₹10-15Cr or rating 87-90
  // C6a: mini auctions have NO marquee set — pass { noMarquee: true } so top
  // players fall into their capped role set instead.
  const sal = player.projectedSalary || player.salary || 0;
  if (!opts.noMarquee) {
    if (sal >= 15 || player.rating >= 91) return "M1";
    if (sal >= 10 || player.rating >= 87) return "M2";
  }

  // Overseas players — separate from capped Indians
  const isOverseas = player.overseas;
  // Uncapped: basePrice < 1Cr AND not overseas AND rating < 80
  const isUncapped = !isOverseas && (player.basePrice || 0) < 1.0 && (player.rating || 0) < 80;

  const pre = isUncapped ? "U" : (isOverseas ? "O" : "C");
  // Distinguish pace vs spin for bowlers
  const isSpin = player.traits?.some(t =>
    t.startsWith("MYSTERY_WEAPON") || t.startsWith("CONTAINER") || t.startsWith("SLOW_CUTTER")
  );

  if (player.role === "WK")   return pre + "W1";
  if (player.role === "AR")   return pre + "A1";
  if (player.role === "BOWL") return isSpin ? pre + "S1" : pre + "P1";
  return pre + "B1";  // BAT
};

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