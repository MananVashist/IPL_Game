// src/tactics.js — runtime access to src/data/tactics_db.json (see
// scripts/gen_tactics.mjs). Every squad player has a profile keyed by Data.js id.
import TACTICS from './data/tactics_db.json';

const BY_ID = Object.fromEntries(TACTICS.map(t => [t.playerId, t]));

export function getTactics(player) {
  return (player && BY_ID[player.id]) || null;
}
export function getStrength(player) { return getTactics(player)?.strengths || null; }
export function getWeakness(player) { return getTactics(player)?.weaknesses || null; }
export function getOppositionPlan(player) { return getTactics(player)?.oppositionPlan || null; }
export function getTrigger(player) { return getTactics(player)?.oppositionPlan?.engineTacticTrigger || null; }

// ── Form / Fatigue display helpers ────────────────────────────────────────────
// Fatigue is real match-engine state (0-100). Per-player form is not tracked yet,
// so we derive a stable baseline "form index" from rating; the engine can later
// write player.form (0-100) to override this.
export function getFatiguePct(player) {
  return Math.max(0, Math.min(100, Math.round(player?.fatigue || 0)));
}
export function getFormPct(player) {
  if (typeof player?.form === 'number') return Math.max(0, Math.min(100, Math.round(player.form)));
  const r = player?.rating || 70;
  return Math.max(35, Math.min(92, Math.round(50 + (r - 70) * 1.6)));
}
export function formLabel(pct) {
  if (pct >= 80) return 'Hot';
  if (pct >= 62) return 'Good';
  if (pct >= 45) return 'Steady';
  return 'Cold';
}
export function fatigueLabel(pct) {
  if (pct >= 70) return 'High';
  if (pct >= 40) return 'Moderate';
  return 'Fresh';
}

// ── Human-readable label for a canonical engine trigger (matchup UI) ───────────
export const TRIGGER_LABELS = {
  FOURTH_STUMP_PACE:      'Fourth-stump seam',
  FULL_SWINGING_NEW_BALL: 'Full swing at stumps',
  HARD_LENGTH_PACE:       'Hard length / short pace',
  SPIN_CHOKE:             'Spin choke',
  CRAMP_FOR_ROOM:         'Cramp for room',
  LEG_SPIN_TRAP:          'Leg-spin trap',
  WIDE_YORKERS:           'Wide yorkers (death)',
  DEFEND_AND_SURVIVE:     'Respect & survive',
  SEE_OFF_NEW_BALL:       'See off the new ball',
  MILK_DONT_SLOG:         'Milk, don’t slog',
  DEFEND_MYSTERY_SPIN:    'Play off the pitch',
  ATTACK_WHEN_WIDE:       'Attack the wide ball',
  TARGET_WEAK_PHASE:      'Target weak phase',
};
export function triggerLabel(trig) { return TRIGGER_LABELS[trig] || trig || '—'; }
