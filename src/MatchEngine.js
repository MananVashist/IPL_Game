// src/MatchEngine.js
// Ball-by-ball match simulation. All match logic lives here.
// Imports shared utilities from EngineUtils.js.

import { getTraitLevel, getMetricSafe } from './EngineUtils';

// ─── WEATHER & PITCH ──────────────────────────────────────────────────────────

function applyWeather(base, conditions, over, inningsNum) {
  const v = { ...base };
  if (conditions === 'Overcast' && over < 6) v.paceMod = (v.paceMod || 1) + 0.20;
  if (conditions === 'Heavy Dew' && inningsNum === 2) {
    v.spinMod = Math.max(0.50, (v.spinMod || 1) - 0.25); // wet ball grips less
    v.paceMod = Math.max(0.70, (v.paceMod || 1) - 0.18); // dew kills seam movement
  }
  // Pitch wear: rough surface rewards spinners progressively in innings 2
  if (inningsNum === 2) {
    const pitchWear = Math.min(0.30, over * 0.015); // peaks at +0.30 by over 20
    v.spinMod = (v.spinMod || 1) + pitchWear;
  }
  return v;
}

// ─── METRIC HELPERS ───────────────────────────────────────────────────────────

/**
 * Roll a per-match form factor for a player.
 * High consistency → narrow spread (player performs near ceiling every game).
 * Low consistency → wide spread (feast or famine, like Sanju Samson).
 * Returns a multiplier centred on 1.0.
 */
function rollFormFactor(player) {
  const consistency = getMetricSafe(player, 'consistency');
  const spread = (10 - consistency) * 0.06; // consistency 9 → ±0.06, consistency 3 → ±0.42
  return Math.max(0.5, Math.min(1.6, 1.0 + (Math.random() - 0.5) * spread * 2));
}

/**
 * Get the dew degradation factor for spin bowling in innings 2.
 * Only applies when conditions === 'Heavy Dew'.
 * Grip reduces progressively — spinners become ineffective by death overs.
 */
function getDewFactor(over, inningsNum, conditions) {
  if (inningsNum !== 2 || conditions !== 'Heavy Dew') return 1.0;
  if (over <= 6)  return 1.0;
  if (over <= 10) return 0.8;
  if (over <= 15) return 0.5;
  return 0.2;
}

/**
 * Resolve a single delivery using metric gaps between bowler weapon and batter defence.
 * Returns a probability modifier { wicketBoost, dotBoost, boundaryBoost } that layers
 * on top of the existing trait-based system in resolveBall().
 *
 * A positive gap (bowler > batter) increases wicket/dot probability.
 * A negative gap (batter > bowler) increases boundary probability.
 * Control determines if the delivery lands — low control triggers loose-ball punishment.
 */
function resolveDelivery(bowler, batter, isSpin, conditions, over, inningsNum, bowlerFormRoll, batterFormRoll) {
  // Pick the primary weapon for this bowler type
  // Spin bowlers: use turn/googly/drift based on traits
  // Pace bowlers: use swing/bouncer/line_and_length/yorker based on phase
  let bowlerWeaponKey, batterDefenceKey;

  if (isSpin) {
    // Pick spin weapon based on bowler's strongest metric
    const turn    = getMetricSafe(bowler, 'bowling.turn');
    const googly  = getMetricSafe(bowler, 'bowling.googly_doosra_bowl');
    const drift   = getMetricSafe(bowler, 'bowling.drift_bowl');
    if (googly >= turn && googly >= drift)      { bowlerWeaponKey = 'bowling.googly_doosra_bowl'; batterDefenceKey = 'spin_vs.googly_doosra'; }
    else if (drift >= turn)                     { bowlerWeaponKey = 'bowling.drift_bowl';          batterDefenceKey = 'spin_vs.drift'; }
    else                                        { bowlerWeaponKey = 'bowling.turn';                batterDefenceKey = 'spin_vs.turn'; }
  } else {
    // Pick pace weapon based on over phase
    if (over < 6) {
      // Powerplay: swing or bouncer
      const swing    = getMetricSafe(bowler, 'bowling.swing');
      const bouncer  = getMetricSafe(bowler, 'bowling.bouncer');
      if (swing >= bouncer) { bowlerWeaponKey = 'bowling.swing';    batterDefenceKey = 'pace_vs.swing'; }
      else                  { bowlerWeaponKey = 'bowling.bouncer';  batterDefenceKey = 'pace_vs.bouncer'; }
    } else if (over >= 16) {
      // Death: yorker or bouncer
      const yorker  = getMetricSafe(bowler, 'bowling.yorker');
      const bouncer = getMetricSafe(bowler, 'bowling.bouncer');
      if (yorker >= bouncer) { bowlerWeaponKey = 'bowling.yorker';   batterDefenceKey = 'pace_vs.yorker'; }
      else                   { bowlerWeaponKey = 'bowling.bouncer';  batterDefenceKey = 'pace_vs.bouncer'; }
    } else {
      // Middle overs: line and length or slower ball
      const lal    = getMetricSafe(bowler, 'bowling.line_and_length');
      const slower = getMetricSafe(bowler, 'bowling.slower_ball');
      if (slower >= lal) { bowlerWeaponKey = 'bowling.slower_ball';     batterDefenceKey = 'pace_vs.slower_ball'; }
      else               { bowlerWeaponKey = 'bowling.line_and_length'; batterDefenceKey = 'pace_vs.line_and_length'; }
    }
  }

  const rawBowler = getMetricSafe(bowler, bowlerWeaponKey);
  const rawBatter = getMetricSafe(batter, batterDefenceKey);

  // Apply form rolls
  const effectiveBowler = rawBowler * bowlerFormRoll;
  const effectiveBatter = rawBatter * batterFormRoll;

  // Apply conditions multiplier to bowler weapon
  let condMult = 1.0;
  if (bowlerWeaponKey === 'bowling.swing'   && conditions === 'Overcast') condMult = 1.4;
  if (bowlerWeaponKey === 'bowling.bouncer' && conditions === 'Overcast') condMult = 1.1;
  if (isSpin) condMult *= getDewFactor(over, inningsNum, conditions);

  const boostedBowler = effectiveBowler * condMult;
  const gap = boostedBowler - effectiveBatter; // positive = bowler winning

  // Control check: does the delivery land where intended?
  const control = getMetricSafe(bowler, 'control') * bowlerFormRoll;
  const lands   = Math.random() * 10 < control;

  if (!lands) {
    // Loose ball — batter's aggression drives punishment
    const aggression = getMetricSafe(batter, 'aggression');
    return { wicketBoost: -0.01, dotBoost: -0.08, boundaryBoost: aggression * 0.018 };
  }

  // Delivery lands — gap shifts probabilities
  // Each point of gap shifts wicket/dot prob by ~1.5%, boundary by ~1.2%
  const gapFactor = gap * 0.015;
  return {
    wicketBoost:   gapFactor * 0.8,
    dotBoost:      gapFactor * 0.5,
    boundaryBoost: -gapFactor * 0.8,
  };
}

/**
 * Apply confidence drop/recovery to a bowler after their over.
 * Called at end of each over in simulateInningsCore.
 * Modifies the in-memory confidence map, not the player object.
 */
function updateBowlerConfidence(bowlerId, runsThisOver, confidenceMap) {
  const current = confidenceMap[bowlerId] ?? 1.0;
  if (runsThisOver >= 18)      confidenceMap[bowlerId] = Math.max(0.6, current - 0.15); // expensive over
  else if (runsThisOver >= 14) confidenceMap[bowlerId] = Math.max(0.7, current - 0.08); // rough over
  else if (runsThisOver <= 6)  confidenceMap[bowlerId] = Math.min(1.2, current + 0.08); // tidy over
  else if (runsThisOver <= 4)  confidenceMap[bowlerId] = Math.min(1.3, current + 0.12); // maiden-ish
}



function evalBatter(batter, ms, fm, syn) {
  if (!batter) return { aggression: 1.0, risk: 1.0, rotation: 1.0 };
  const { wicketsDown, ballsRemaining, runsNeeded, targetScore, phase } = ms;
  let aggression = 1.0, risk = 1.0, rotation = 1.0;

  // Trait baselines
  if (getTraitLevel(batter, 'RUN_MACHINE') > 0)  { aggression *= 1.10; risk *= 0.85; rotation *= 1.15; }
  if (getTraitLevel(batter, 'ANCHOR') > 0)        { aggression *= 0.85; risk *= 0.60; rotation *= 1.20; }
  if (getTraitLevel(batter, 'STRIKE_ROTATOR') > 0) rotation *= (1 + getTraitLevel(batter, 'STRIKE_ROTATOR') * 0.15);

  // Phase-specific trait modifiers
  if (phase === 'POWERPLAY' && getTraitLevel(batter, 'PP_EXPLOSIVE') > 0)  { aggression *= 1.40; risk *= 1.25; }
  if (phase === 'DEATH'     && getTraitLevel(batter, 'DEATH_FINISHER') > 0) { aggression *= 1.50; risk *= 1.30; }

  // Hyper-aggressive powerplay: PP_EXPLOSIVE L3+ or any PINCH_HITTER level
  if (phase === 'POWERPLAY' && (getTraitLevel(batter, 'PP_EXPLOSIVE') >= 3 || getTraitLevel(batter, 'PINCH_HITTER') >= 1)) {
    aggression *= 1.20; risk *= 1.15;
  }
  // Deep anchor profile
  if (getTraitLevel(batter, 'ANCHOR') >= 3) { rotation *= 1.18; risk *= 0.78; }
  // Death finisher L2+
  if (phase === 'DEATH' && getTraitLevel(batter, 'DEATH_FINISHER') >= 2) aggression *= 1.20;

  if (wicketsDown > 4) { aggression *= 0.80; risk *= 0.70; } // Collapse caution

  // Chase pressure
  if (targetScore && runsNeeded > 0 && ballsRemaining > 0) {
    const rr = (runsNeeded / ballsRemaining) * 6;
    if (rr > 12)      { aggression *= 1.35; risk *= 1.30; }
    else if (rr > 10) { aggression *= 1.15; risk *= 1.15; }
    else if (rr < 7)  { aggression *= 0.90; risk *= 0.85; }
  }

  if ((batter.fatigue || 0) > 60) { aggression *= 0.88; risk *= 1.20; }

  // Dot-ball pressure: 3+ consecutive dots → forced aggression + elevated risk
  if ((ms.pressure || 0) >= 3) { aggression *= 1.15; risk *= 1.30; }

  if (fm)  aggression *= fm;
  if (syn) aggression *= 1.02;

  return { aggression, risk, rotation };
}

// ─── BOWLER EVALUATION ────────────────────────────────────────────────────────

function evalBowler(bowler, phase, venue) {
  if (!bowler) return { strikePower: 1.0, control: 1.0 };
  let sp = 1.0, ctrl = 1.0;

  const strikeLevel    = getTraitLevel(bowler, 'STRIKE_BOWLER');
  const containerLevel = getTraitLevel(bowler, 'CONTAINER') || getTraitLevel(bowler, 'LINE_AND_LENGTH');

  if (strikeLevel    > 0) { sp *= (1 + strikeLevel * 0.08);    ctrl *= (1 - strikeLevel * 0.03); }
  if (containerLevel > 0) { sp *= (1 - containerLevel * 0.04); ctrl *= (1 + containerLevel * 0.10); }

  const isSpin = bowler.traits?.some(t =>
    t.startsWith('SPIN') || t.startsWith('MYSTERY_WEAPON') || t.startsWith('SLOW_CUTTER'));

  const sv = venue || { paceMod: 1, spinMod: 1 };
  if (!isSpin) sp   *= (sv.paceMod || 1);
  if (isSpin)  ctrl *= (1 / Math.max(0.5, sv.spinMod || 1));

  if ((bowler.fatigue || 0) > 40) { sp *= 0.85; ctrl *= 1.15; }
  return { strikePower: sp, control: ctrl };
}

// ─── TRAIT + RATING MATCHUP RESOLVER ─────────────────────────────────────────

function resolveTraitAndRatingMatchups(batter, bowler, phase, tactics, ms) {
  let batMod  = { aggression: 1.0, risk: 1.0, rotation: 1.0 };
  let bowlMod = { strike: 1.0, control: 1.0 };

  // 1. Rating gap
  const ratingDiff = Math.max(-25, Math.min(25, (batter.rating || 75) - (bowler.rating || 75)));
  if (ratingDiff > 0) {
    batMod.aggression *= (1 + ratingDiff * 0.01);
    batMod.risk       *= Math.max(0.6, 1 - ratingDiff * 0.015);
    batMod.rotation   *= (1 + ratingDiff * 0.02);
  } else if (ratingDiff < 0) {
    bowlMod.strike  *= (1 + Math.abs(ratingDiff) * 0.015);
    bowlMod.control *= (1 + Math.abs(ratingDiff) * 0.01);
  }

  // 2. Trait matchup modifiers
  let strikeRateMod = 1.0, wicketMod = 1.0;
  const bL = (t) => getTraitLevel(batter, t);
  const wL = (t) => getTraitLevel(bowler, t);

  // Short ball
  if (bL('SHORT_BALL_VULNERABLE') > 0 && wL('SHORT_BALL_SPECIALIST') > 0) {
    strikeRateMod -= 0.05 * bL('SHORT_BALL_VULNERABLE');
    wicketMod     += 0.10 * wL('SHORT_BALL_SPECIALIST');
  }
  if (bL('SHORT_BALL_DOMINANT') > 0 && wL('SHORT_BALL_SPECIALIST') > 0) {
    strikeRateMod += 0.08 * bL('SHORT_BALL_DOMINANT');
    wicketMod     -= 0.05 * bL('SHORT_BALL_DOMINANT');
  }

  // Spin/pace bash
  const isSpinBowler = bowler.traits?.some(t =>
    t.startsWith('SPIN') || t.startsWith('MYSTERY_WEAPON') || t.startsWith('SLOW_CUTTER') || t.startsWith('CONTAINER'));
  if (bL('SPIN_BASH') > 0 && isSpinBowler) strikeRateMod += 0.06 * bL('SPIN_BASH');
  if (bL('PACE_BASH') > 0 && bowler.traits?.some(t =>
      t.startsWith('SWING_PRODIGY') || t.startsWith('SHORT_BALL_SPECIALIST') || t.startsWith('YORKER'))) {
    strikeRateMod += 0.06 * bL('PACE_BASH');
  }

  // Death over matchups (overs 16-20)
  if (phase === 'DEATH') {
    if (bL('DEATH_FINISHER')   > 0) strikeRateMod += 0.04 * bL('DEATH_FINISHER');
    if (wL('YORKER_MACHINIST') > 0) strikeRateMod -= 0.04 * wL('YORKER_MACHINIST');
    if (wL('EXPENSIVE_DEATH')  > 0) strikeRateMod += 0.08 * wL('EXPENSIVE_DEATH');
  }

  // Mystery weapon + swing
  if (wL('MYSTERY_WEAPON') > 0) wicketMod += 0.05 * wL('MYSTERY_WEAPON');
  const swingLevel = wL('SWING_PRODIGY');
  if (swingLevel > 0 && phase === 'POWERPLAY') {
    wicketMod     *= (1 + swingLevel * 0.08);
    strikeRateMod *= (1 - swingLevel * 0.04);
  }

  // Platoon angle: left-arm vs opposite-handed batter
  const bowlerIsLeftArm    = bowler.hand === 'L' || wL('LEFT_ARM') > 0;
  const batterIsLeftHanded = batter.hand === 'L';
  if (bowlerIsLeftArm !== batterIsLeftHanded) {
    wicketMod     *= 1.08;
    strikeRateMod *= 0.94;
  }

  batMod.aggression *= strikeRateMod;
  bowlMod.strike    *= wicketMod;

  // 3. Tactical layer
  if (tactics) {
    if (phase === 'POWERPLAY') {
      if (tactics.ppStrategy === 'attack') { batMod.aggression *= 1.15; batMod.risk *= 1.12; }
      if (tactics.ppStrategy === 'build')  { batMod.aggression *= 0.88; batMod.risk *= 0.85; batMod.rotation *= 1.10; }
    }
    if (tactics.gameplan === 'aggressive') { batMod.aggression *= 1.10; batMod.risk *= 1.08; }
    if (tactics.gameplan === 'defensive')  { batMod.aggression *= 0.88; batMod.risk *= 0.90; batMod.rotation *= 1.15; }
    if (tactics._timeoutTactic && ms.over >= 10 && ms.over < 13) {
      if (tactics._timeoutTactic === 'attack') { batMod.aggression *= 1.25; batMod.risk *= 1.15; }
      if (tactics._timeoutTactic === 'defend') { bowlMod.control *= 1.20; batMod.risk *= 0.85; batMod.rotation *= 1.10; }
    }
  }

  return { batMod, bowlMod };
}

// ─── BALL RESOLUTION ──────────────────────────────────────────────────────────

function resolveBall(batter, bowler, venue, ms, tactics, fm, syn, bowlerFormRoll, batterFormRoll, conditions, inningsNum) {
  if (!batter || !bowler) return { runs: 1, wicket: false, fours: 0, sixes: 0 };

  const batBase  = evalBatter(batter, ms, fm, syn);
  const bowlBase = evalBowler(bowler, ms.phase, venue);
  const mods     = resolveTraitAndRatingMatchups(batter, bowler, ms.phase, tactics, ms);

  const finalAggression = batBase.aggression  * mods.batMod.aggression;
  const finalRisk       = batBase.risk        * mods.batMod.risk;
  const finalRotation   = batBase.rotation    * mods.batMod.rotation;
  const finalStrike     = bowlBase.strikePower * mods.bowlMod.strike;
  const finalControl    = bowlBase.control    * mods.bowlMod.control;

  // Base probabilities from trait/rating system
  let wktProb      = 0.045 * (finalRisk / finalControl) * finalStrike;
  let boundaryProb = 0.180 * (finalAggression / finalControl);
  const rotEdge    = (finalRotation - 1.0) * 0.15;
  let dotProb      = Math.max(0.10, 0.35 - rotEdge + finalControl * 0.05);
  let singleProb   = Math.max(0.20, 0.35 + rotEdge);

  // ── Layer metric-gap resolution on top ──
  const isSpin = bowler.traits?.some(t =>
    t.startsWith('SPIN') || t.startsWith('MYSTERY_WEAPON') ||
    t.startsWith('SLOW_CUTTER') || t.startsWith('CONTAINER')
  );
  const bfr = bowlerFormRoll ?? 1.0;
  const tfr = batterFormRoll ?? 1.0;
  const cond = conditions || 'Clear';
  const inn  = inningsNum || 1;

  const metricShift = resolveDelivery(bowler, batter, isSpin, cond, ms.over, inn, bfr, tfr);
  wktProb      = Math.max(0.01, wktProb      + metricShift.wicketBoost);
  dotProb      = Math.max(0.05, dotProb      + metricShift.dotBoost);
  boundaryProb = Math.max(0.04, boundaryProb + metricShift.boundaryBoost);

  // ── User matchup instruction: "bowl [type] to [batter]" ──
  // Only applies when the current bowler is actually capable of the
  // instructed type — picking a pure pace bowler and instructing "spin"
  // against a given batter has no effect, by design.
  // Bowler-specific when a bowlerId is set ("Bumrah yorkers at Pant") — the edge
  // applies only when THAT bowler is on to THAT batter. Legacy type-only matchups
  // (no bowlerId) still apply to any capable bowler.
  const instruction = tactics?.matchupTargets?.find(t =>
    t.batterId === batter.id && (!t.bowlerId || t.bowlerId === bowler.id));
  if (instruction) {
    const bowlerCanExecute =
      (instruction.bowlingType === 'spin'       && isSpin) ||
      (instruction.bowlingType === 'pace'       && !isSpin) ||
      (instruction.bowlingType === 'short_ball' && getMetricSafe(bowler, 'bowling.bouncer') >= 6) ||
      (instruction.bowlingType === 'yorker'     && getMetricSafe(bowler, 'bowling.yorker') >= 6) ||
      (instruction.bowlingType === 'container'  && (getMetricSafe(bowler, 'bowling.line_and_length') >= 6 || getTraitLevel(bowler, 'CONTAINER') > 0));
    if (bowlerCanExecute) {
      // The edge is FORM- and MORALE-based, so a good plan doesn't always land:
      // bfr already blends the bowler's per-match form roll × running confidence
      // (morale). Out of form / low confidence → the matchup barely helps; on a
      // roll → it bites harder. Never a guarantee — it's a probability tilt.
      const edge = Math.max(0.35, Math.min(1.4, bfr));
      wktProb      = Math.max(0.01, wktProb + 0.012 * edge);
      dotProb      = Math.max(0.05, dotProb + 0.02  * edge);
      boundaryProb = Math.max(0.04, boundaryProb - 0.015 * edge);
    }
  }

  const seed = Math.random();
  let cum = 0;
  cum += wktProb;      if (seed < cum) return { runs: 0, wicket: true,  fours: 0, sixes: 0 };
  cum += boundaryProb; if (seed < cum) { const six = Math.random() > 0.65; return { runs: six ? 6 : 4, wicket: false, fours: six ? 0 : 1, sixes: six ? 1 : 0 }; }
  cum += dotProb;      if (seed < cum) return { runs: 0, wicket: false, fours: 0, sixes: 0 };
  cum += singleProb;   if (seed < cum) return { runs: 1, wicket: false, fours: 0, sixes: 0 };
  return { runs: 2, wicket: false, fours: 0, sixes: 0 };
}

// ─── BOWLER SELECTION ─────────────────────────────────────────────────────────

function isEligibleBowler(player) {
  if (!player) return false;
  if (player.role === 'BOWL' || player.role === 'AR') return true;
  // BAT/WK can only bowl if they have PART_TIME_SNIPER trait
  return getTraitLevel(player, 'PART_TIME_SNIPER') > 0;
}

/**
 * Score how well-suited a bowler is to the current phase, using their metric
 * profile. Used to break ties when multiple bowlers have bowled the same
 * number of overs — ensures swing bowlers actually get the new ball, death
 * specialists actually bowl at the death, etc.
 */
function phaseSuitabilityScore(bowler, phase) {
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
 * Pick the bowler for this over.
 * - Respects the user's bowlXI order as a soft preference: earlier-listed
 *   bowlers (who were sorted bowlers-first by role in MatchdayTacticsUI) get
 *   first claim on overs, but the 4-over cap and phase suitability still apply.
 * - When no user tactics are supplied (AI side), falls back to picking the
 *   bowler whose metric profile best suits the current phase among those
 *   with the fewest overs bowled — so AI sides also use specialists sensibly.
 */
function pickBowler(bowlers, oversBowled, phase, tactics, striker, prevBowlerId) {
  const underLimit = bowlers.filter(b => (oversBowled[b.id] || 0) < 4);
  const eligible   = underLimit.filter(isEligibleBowler);
  const pool = eligible.length ? eligible : underLimit;
  if (!pool.length) return bowlers[0];

  // Matchup preference (user's "bring Bumrah on when Pant is in"): if the batter
  // on strike has an assigned matchup bowler who is available this over (under
  // their 4-over limit, not bowling consecutive overs), bring them on.
  const mt = tactics?.matchupTargets?.find(t => t.bowlerId && t.batterId === striker?.id);
  if (mt && mt.bowlerId !== prevBowlerId) {
    const assigned = pool.find(b => b.id === mt.bowlerId);
    if (assigned) return assigned;
  }

  const min   = Math.min(...pool.map(b => oversBowled[b.id] || 0));
  const least = pool.filter(b => (oversBowled[b.id] || 0) === min);
  if (least.length === 1) return least[0];

  // User-specified bowling order: prefer whoever appears earliest in tactics.bowlXI
  const userOrder = tactics?.bowlXI;
  if (userOrder?.length) {
    const ordered = [...least].sort((a, b) => {
      const ai = userOrder.indexOf(a.id), bi = userOrder.indexOf(b.id);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
    // Among the top-ranked (lowest index) tied bowlers, still let phase suitability
    // break further ties so a death specialist isn't forced into the powerplay
    // purely because they were listed first.
    const topRank = userOrder.indexOf(ordered[0].id);
    const topTied = ordered.filter(b => userOrder.indexOf(b.id) === topRank);
    if (topTied.length === 1) return topTied[0];
    return topTied.sort((a, b) => phaseSuitabilityScore(b, phase) - phaseSuitabilityScore(a, phase))[0];
  }

  // No explicit user order (AI side): pick by phase suitability among tied bowlers
  return least.sort((a, b) => phaseSuitabilityScore(b, phase) - phaseSuitabilityScore(a, phase))[0];
}

// ─── INNINGS LOOP ─────────────────────────────────────────────────────────────

function simulateInningsCore(batters, bowlers, venue, tactics, inningsNum, targetScore, conditions, fm, syn, pauseAt, resumeFrom) {
  const bats = batters.filter(Boolean), bwls = bowlers.filter(Boolean);
  if (!bats.length || !bwls.length) return { runs: 130, wickets: 10, overs: 20, playerStats: [], bowlerStats: [], paused: false };

  let runs = resumeFrom?.runs || 0, wickets = resumeFrom?.wickets || 0, ballsBowled = resumeFrom?.ballsBowled || 0;
  let si = resumeFrom?.strikerIdx || 0, nsi = resumeFrom?.nonStrikerIdx || 1;
  const ob     = resumeFrom?.oversBowled  || {};
  const pStats = resumeFrom?.playerStats  || bats.map(p => ({ id: p.id, name: p.name, runs: 0, balls: 0, fours: 0, sixes: 0, dismissed: false, sr: 0 }));
  const bStats = resumeFrom?.bowlerStats  || bwls.map(p => ({ id: p.id, name: p.name, overs: 0, runs: 0, wickets: 0, economy: 0 }));
  const startOver   = resumeFrom ? Math.floor(ballsBowled / 6) : 0;
  const batterDots  = {}; // consecutive dot-ball counter per batter

  // ── Roll per-match form factors for each player ──
  const batterForm  = {};
  const bowlerForm  = {};
  bats.forEach(p => { batterForm[p.id]  = rollFormFactor(p); });
  bwls.forEach(p => { bowlerForm[p.id]  = rollFormFactor(p); });

  // ── Per-match confidence map for bowlers (modified by expensive/tidy overs) ──
  const confidence = {}; // bowlerId → confidence multiplier (0.6–1.3)
  let prevBowlerId = null; // last over's bowler — no consecutive overs for matchup picks

  for (let over = startOver; over < 20 && wickets < 10; over++) {
    if (pauseAt !== null && over === pauseAt) {
      return { runs, wickets, ballsBowled, overs: parseFloat((ballsBowled / 6).toFixed(1)), pStats, bStats, si, nsi, ob, paused: true };
    }
    if (targetScore !== null && runs >= targetScore) break;

    const phase = over < 6 ? 'POWERPLAY' : over >= 16 ? 'DEATH' : 'MIDDLE';
    const wv    = applyWeather(venue || { paceMod: 1, spinMod: 1 }, conditions, over, inningsNum);
    const ab    = pickBowler(bwls, ob, phase, tactics, bats[si], prevBowlerId) || bwls[0];
    prevBowlerId = ab.id;
    const bStat = bStats.find(b => b.id === ab.id) || bStats[0];
    ob[ab.id]   = (ob[ab.id] || 0) + 1;

    // Effective bowler form = base form roll × confidence modifier
    const conf      = confidence[ab.id] ?? 1.0;
    const bfr       = (bowlerForm[ab.id] ?? 1.0) * conf;
    let runsThisOver = 0;

    for (let ball = 0; ball < 6 && wickets < 10; ball++) {
      if (targetScore !== null && runs >= targetScore) break;
      if (si >= bats.length) break;
      ballsBowled++;
      const striker = bats[si]; if (!striker) break;

      const tfr  = batterForm[striker.id] ?? 1.0;
      const ms   = { phase, over, wicketsDown: wickets, ballsRemaining: 120 - ballsBowled, runsNeeded: targetScore !== null ? targetScore - runs : 0, targetScore, pressure: batterDots[striker.id] || 0 };
      const out  = resolveBall(striker, ab, wv, ms, tactics, fm, syn, bfr, tfr, conditions, inningsNum);

      const sStat = pStats.find(s => s.id === striker.id);
      if (sStat) sStat.balls++;
      if (bStat) bStat.runs += out.runs;

      if (out.wicket) {
        batterDots[striker.id] = 0;
        wickets++; if (sStat) sStat.dismissed = true; if (bStat) bStat.wickets++;
        si = Math.max(si, nsi) + 1;
      } else {
        batterDots[striker.id] = out.runs === 0 ? (batterDots[striker.id] || 0) + 1 : 0;
        runs += out.runs; runsThisOver += out.runs;
        if (sStat) { sStat.runs += out.runs; sStat.fours += out.fours; sStat.sixes += out.sixes; }
        if (out.runs % 2 === 1) { let t = si; si = nsi; nsi = t; }
      }
    }

    // Update bowler confidence based on this over's economy
    updateBowlerConfidence(ab.id, runsThisOver, confidence);

    { let t = si; si = nsi; nsi = t; } // Swap at end of over
    if (bStat) { bStat.overs = parseFloat((bStat.overs + 1).toFixed(1)); bStat.economy = bStat.overs > 0 ? parseFloat((bStat.runs / bStat.overs).toFixed(2)) : 0; }
  }
  pStats.forEach(s => { s.sr = s.balls > 0 ? parseFloat(((s.runs / s.balls) * 100).toFixed(1)) : 0; });
  return { runs, wickets, ballsBowled, overs: parseFloat((ballsBowled / 6).toFixed(1)), pStats, bStats, paused: false };
}

// ─── PUBLIC MATCH API ─────────────────────────────────────────────────────────

export function simulateInnings(bat, bowl, venue, tactics, inningsNum, target = null) {
  const r = simulateInningsCore(bat, bowl, venue, tactics, inningsNum, target, 'Clear', 1.0, false, null, null);
  return { ...r, playerStats: r.pStats || [], bowlerStats: r.bStats || [] };
}

export function preMatchFitnessCheck(squad, batXI, bowlXI) {
  const playing = new Set([...(batXI || []), ...(bowlXI || [])]);
  const events  = [];
  (squad || []).forEach(p => {
    if (!playing.has(p.id)) return;
    if ((p.fatigue || 0) > 75) {
      if (p.niggle) { if (Math.random() < 0.30) events.push({ playerId: p.id, event: 'major_injury' }); }
      else          { if (Math.random() < 0.25) events.push({ playerId: p.id, event: 'niggle' }); }
    }
  });
  return events;
}

export function postMatchFatigueUpdate(squad, batXI, bowlXI) {
  const playing   = new Set([...(batXI || []), ...(bowlXI || [])]);
  const hasLeader = (squad || []).some(p =>
    playing.has(p.id) && (getTraitLevel(p, 'LEADERSHIP') > 0 || getTraitLevel(p, 'CAPTAIN_MATERIAL') > 0)
  );
  const gain    = hasLeader ? 10 : 15;
  const recover = 20;
  return (squad || []).map(p => ({
    ...p,
    fatigue: playing.has(p.id)
      ? Math.min(100, (p.fatigue || 0) + gain)
      : Math.max(0,   (p.fatigue || 0) - recover),
  }));
}

/**
 * Roll the toss outcome client-side, before simulation starts.
 * Used by the tactics UI to show toss result + conditions analysis
 * before the user confirms their batting/bowling decision.
 *
 * tossPreference: 'bat' | 'bowl' — what the user said they'd choose if they win
 * Returns { tossWon, userBatsFirst }
 */
export function rollToss(tossPreference) {
  const tossWon = Math.random() > 0.5;
  const userBatsFirst = tossWon ? (tossPreference === 'bat') : (tossPreference !== 'bat');
  return { tossWon, userBatsFirst };
}

export function simulateFullMatch(mySquad, oppTeam, allSquads, tactics, venue, opts = {}) {
  const { conditions = 'Clear', formMultiplier = 1.0, synergyBonus = false, preRolledToss = null } = opts;
  const sv = venue || { paceMod: 1, spinMod: 1, name: 'Unknown', parScore: 175 };

  const pad = (xi, full) => {
    const ps = xi.map(id => (full || []).find(p => p.id === id)).filter(Boolean);
    if (ps.length >= 11) return ps.slice(0, 11);
    const ex = (full || []).filter(p => !ps.find(x => x.id === p.id));
    return [...ps, ...ex].slice(0, 11);
  };

  const myBat  = pad(tactics?.batXI  || [], mySquad);
  const myBowl = pad(tactics?.bowlXI || [], mySquad);
  const oppSq  = (allSquads?.[oppTeam] || []).filter(Boolean);
  const oppBat = oppSq.slice(0, 11), oppBowl = oppSq.slice(0, 11);

  const { tossWon, userBatsFirst } = preRolledToss || rollToss(tactics?.toss);
  const mentorInXI   = myBat.some(p => getTraitLevel(p, 'LEADERSHIP') > 0 || getTraitLevel(p, 'CAPTAIN_MATERIAL') > 0);

  const [i1Bat, i1Bowl, i2Bat, i2Bowl] = userBatsFirst
    ? [myBat, oppBowl, oppBat, myBowl]
    : [oppBat, myBowl, myBat, oppBowl];

  const inn1raw = simulateInningsCore(i1Bat, i1Bowl, sv, userBatsFirst ? null : tactics, 1, null, conditions, formMultiplier, synergyBonus, null, null);
  const inn1    = { ...inn1raw, playerStats: inn1raw.pStats || [], bowlerStats: inn1raw.bStats || [] };

  return {
    paused: true, pausedAt: 'between_innings',
    completedInn1: inn1, inn1Target: inn1.runs + 1,
    i2Bat, i2Bowl, myBat, myBowl, userBatsFirst, tossWon, conditions, formMultiplier, synergyBonus, mentorInXI, oppTeam,
    tossDetails: `${tossWon ? 'You' : oppTeam} won the toss. ${userBatsFirst ? 'Batting' : 'Bowling'} first.`,
  };
}

export function resumeMatch(pausedState, timeoutTactic, updatedTactics) {
  const { completedInn1, inn1Target, i2Bat, i2Bowl, myBat, myBowl, userBatsFirst, tossWon, conditions, formMultiplier, synergyBonus, mentorInXI, oppTeam } = pausedState;
  const tacs = { ...(updatedTactics || {}) };
  if (timeoutTactic) tacs._timeoutTactic = timeoutTactic;

  const inn2raw = simulateInningsCore(i2Bat, i2Bowl, {}, userBatsFirst ? tacs : null, 2, inn1Target, conditions, formMultiplier, synergyBonus, null, null);
  const inn2    = { ...inn2raw, playerStats: inn2raw.pStats || [], bowlerStats: inn2raw.bStats || [] };

  return buildResult(completedInn1, inn2, userBatsFirst, tossWon, oppTeam || '???', mentorInXI, myBat || [], myBowl || []);
}

// ─── MATCH INSIGHTS ENGINE ────────────────────────────────────────────────────
function generateMatchInsights(myBat, myBowl, uInn, oInn, userBatsFirst, userWon) {
  const insights = [];
  const tl = (player, prefix) => {
    if (!player?.traits) return 0;
    const t = player.traits.find(x => x.startsWith(prefix));
    return t ? (parseInt(t.split('_').pop(), 10) || 0) : 0;
  };

  // ── Batting composition insights ──
  if (myBat?.length) {
    const anchors = myBat.filter(p => tl(p, 'ANCHOR') >= 2);
    const finishers = myBat.filter(p => tl(p, 'DEATH_FINISHER') >= 2);
    const ppPlayers = myBat.filter(p => tl(p, 'PP_EXPLOSIVE') >= 2);
    const userRuns = uInn?.runs || 0;

    if (anchors.length >= 2 && userRuns < 155) {
      insights.push({
        type: 'warning',
        text: `${anchors.map(p => p.name).join(' & ')} anchored the innings but the ${anchors.length}-anchor setup suppressed the scoring rate — other hitters couldn't compensate.`,
      });
    }
    if (ppPlayers.length === 0 && userRuns < 50) {
      insights.push({ type: 'warning', text: 'No powerplay specialist in the top order — slow start gave the opposition momentum early.' });
    }
    if (ppPlayers.length >= 2 && userRuns > 60) {
      insights.push({ type: 'positive', text: `${ppPlayers[0].name} and ${ppPlayers[1].name} exploded in the powerplay — the aggressive top order set up the total.` });
    }
    if (finishers.length === 0 && userRuns < 165) {
      insights.push({ type: 'warning', text: 'No death finisher in the XI — the innings ran out of steam in the final overs.' });
    }
    if (finishers.length >= 1 && userRuns > 175) {
      insights.push({ type: 'positive', text: `${finishers[0].name}'s death-hitting was decisive — the late acceleration made the total defendable.` });
    }

    // Short-ball vulnerability
    const vulnPlayers = myBat.filter(p => tl(p, 'SHORT_BALL_VULNERABLE') >= 2);
    const dismissed = uInn?.playerStats?.filter(p => p.dismissed && p.runs < 15) || [];
    if (vulnPlayers.length >= 2 && dismissed.length >= 2) {
      insights.push({ type: 'warning', text: `${vulnPlayers.map(p => p.name).join(' & ')} struggled against short-pitched bowling — their vulnerability was exploited repeatedly.` });
    }
  }

  // ── Bowling composition insights ──
  if (myBowl?.length) {
    const yorkers = myBowl.filter(p => tl(p, 'YORKER_MACHINIST') >= 2);
    const containers = myBowl.filter(p => tl(p, 'CONTAINER') >= 2 || tl(p, 'LINE_AND_LENGTH') >= 2);
    const strikers = myBowl.filter(p => tl(p, 'STRIKE_BOWLER') >= 2);
    const expensiveDeath = myBowl.filter(p => tl(p, 'EXPENSIVE_DEATH') >= 1);
    const oppRuns = oInn?.runs || 0;
    const topWkts = (oInn?.bowlerStats || []).sort((a, b) => b.wickets - a.wickets)[0];

    if (expensiveDeath.length >= 2 && oppRuns > 175) {
      insights.push({ type: 'warning', text: `${expensiveDeath.map(p => p.name).join(' & ')} leaked heavily in the death overs — the bowling attack had no reliable finisher.` });
    }
    if (yorkers.length >= 1 && oppRuns < 155) {
      insights.push({ type: 'positive', text: `${yorkers[0].name}'s yorkers at death shut down the opposition — a key factor in keeping the total manageable.` });
    }
    if (strikers.length === 0 && (oInn?.wickets || 0) < 5) {
      insights.push({ type: 'warning', text: 'No strike bowler in the XI — the opposition batted through without losing enough wickets in the middle overs.' });
    }
    if (strikers.length >= 1 && (oInn?.wickets || 0) >= 7) {
      insights.push({ type: 'positive', text: `${strikers[0].name} led the bowling attack with wickets at crucial moments — the early breakthroughs changed the game.` });
    }
    if (containers.length === 0 && oppRuns > 160) {
      insights.push({ type: 'warning', text: 'No middle-overs container in the XI — runs leaked steadily through overs 7–15 without a holding bowler.' });
    }
    if (topWkts && topWkts.wickets >= 3) {
      insights.push({ type: 'positive', text: `${topWkts.name} was outstanding — ${topWkts.wickets}/${topWkts.runs} in ${topWkts.overs} overs. Economy: ${topWkts.economy}.` });
    }
  }

  // ── Match-level insight ──
  const margin = Math.abs((uInn?.runs || 0) - (oInn?.runs || 0));
  if (!userWon && margin <= 10 && userBatsFirst) {
    insights.push({ type: 'warning', text: `Lost by just ${margin} runs — this one was there for the taking. A stronger death batting lineup might have been decisive.` });
  }
  if (userWon && !userBatsFirst && (uInn?.wickets || 0) <= 4) {
    insights.push({ type: 'positive', text: `Chased comfortably with wickets to spare — the batting lineup had both depth and firepower.` });
  }

  return insights.slice(0, 4); // cap at 4 per match
}

function buildResult(inn1, inn2, userBatsFirst, tossWon, oppTeam, mentorInXI, myBat, myBowl) {
  const uInn = userBatsFirst ? inn1 : inn2;
  const oInn = userBatsFirst ? inn2 : inn1;
  const userWon = uInn.runs > oInn.runs || (uInn.runs === oInn.runs && !userBatsFirst && inn2.wickets < 10);

  let margin;
  if (userBatsFirst) margin = userWon ? `Won by ${uInn.runs - oInn.runs} runs`       : `Lost by ${10 - oInn.wickets} wickets`;
  else               margin = userWon ? `Won by ${10 - uInn.wickets} wickets`         : `Lost by ${oInn.runs - uInn.runs} runs`;

  const allPerf = [
    ...(uInn.playerStats || []).map(p => ({ name: p.name, pts: p.runs + (p.runs > 50 ? 20 : 0) + (p.sixes || 0) * 3 })),
    ...(uInn.bowlerStats || []).map(b => ({ name: b.name, pts: b.wickets * 25 + Math.max(0, 24 - b.runs) })),
  ].sort((a, b) => b.pts - a.pts);

  // Assign batting/bowling arrays based on who batted when
  const effectiveMyBat  = myBat  || [];
  const effectiveMyBowl = myBowl || [];

  const insights = generateMatchInsights(effectiveMyBat, effectiveMyBowl, uInn, oInn, userBatsFirst, userWon);

  return {
    paused: false, won: userWon, resultText: margin,
    manOfTheMatch: allPerf[0]?.name || 'N/A',
    tossDetails: `${tossWon ? 'You' : oppTeam} won the toss. ${userBatsFirst ? 'Batting' : 'Bowling'} first.`,
    userScore: `${uInn.runs}/${uInn.wickets} (${uInn.overs})`,
    oppScore:  `${oInn.runs}/${oInn.wickets} (${oInn.overs})`,
    userCard: uInn.playerStats || [], userBowlingCard: uInn.bowlerStats || [],
    oppCard:  oInn.playerStats || [], oppBowlingCard:  oInn.bowlerStats || [],
    inn1, inn2, userBatsFirst, mentorInXI, insights,
  };
}

export function simulateLeagueStageBackplane(schedule, standings, myTeam, allSquads) {
  let upd = [...standings];
  schedule.forEach(m => {
    if (m.result) return;
    const t1r  = Math.floor(Math.random() * 75) + 140;
    const t2r  = Math.floor(Math.random() * 72) + 138;
    const t1Won = t1r > t2r;
    upd = upd.map(row => {
      if (row.team === myTeam)     return { ...row, played: row.played + 1, won: row.won + (t1Won ? 1 : 0),  lost: row.lost + (t1Won ? 0 : 1),  pts: row.pts + (t1Won ? 2 : 0),  nrr: parseFloat(((row.nrr || 0) + (Math.random() * 0.2 - 0.1)).toFixed(3)) };
      if (row.team === m.opponent) return { ...row, played: row.played + 1, won: row.won + (!t1Won ? 1 : 0), lost: row.lost + (!t1Won ? 0 : 1), pts: row.pts + (!t1Won ? 2 : 0), nrr: parseFloat(((row.nrr || 0) + (Math.random() * 0.2 - 0.1)).toFixed(3)) };
      return row;
    });
    m.result       = t1Won ? 'won' : 'lost';
    m.scoreDisplay = `${t1r}/6 vs ${t2r}/8`;
  });
  upd = upd.map(row => {
    const gap = 14 - row.played;
    let vw = 0; for (let i = 0; i < gap; i++) if (Math.random() > 0.5) vw++;
    return { ...row, played: 14, won: row.won + vw, lost: row.lost + (gap - vw), pts: row.pts + vw * 2 };
  });
  return { updatedStandings: upd, updatedSchedule: schedule };
}