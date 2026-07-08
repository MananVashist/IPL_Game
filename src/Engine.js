// src/Engine.js
// Advanced Match Engine: Traits, Ratings, Tactical Matchups, and Realistic Limitations

// ─── UTILITIES & PARSERS ─────────────────────────────────────────────────────

export function getTraitLevel(player, traitPrefix) {
  if (!player || !player.traits) return 0;
  const trait = player.traits.find(t => t.startsWith(traitPrefix));
  if (!trait) return 0;
  return parseInt(trait.split('_').pop(), 10) || 0;
}

export function generateMatchConditions() {
  const r = Math.random();
  if (r < 0.50) return 'Clear';
  if (r < 0.78) return 'Overcast';
  return 'Heavy Dew';
}

function applyWeather(base, conditions, over, inningsNum) {
  const v = { ...base };
  if (conditions === 'Overcast' && over < 6) v.paceMod = (v.paceMod || 1) + 0.20;
  if (conditions === 'Heavy Dew' && inningsNum === 2) {
    v.spinMod = Math.max(0.50, (v.spinMod || 1) - 0.25); // wet ball grips less for spinners
    v.paceMod = Math.max(0.70, (v.paceMod || 1) - 0.18); // dew kills seam movement
  }
  // Pitch wear: rough surface progressively rewards spinners in Innings 2
  if (inningsNum === 2) {
    const pitchWear = Math.min(0.30, over * 0.015); // peaks at +0.30 by over 20
    v.spinMod = (v.spinMod || 1) + pitchWear;
  }
  return v;
}

// ─── AUCTION PRICING HELPER ──────────────────────────────────────────────────

export const getAuctionBasePrice = (player) => {
  if (!player) return 0.5;
  // If projected salary is higher than current salary, base price is 50% of projected.
  return player.projectedSalary > player.salary 
    ? player.projectedSalary * 0.5 
    : player.basePrice;
};

// ─── AUCTION SET HELPERS ─────────────────────────────────────────────────────

export const AUCTION_SETS = [
  { id: "M1", name: "Marquee Players" },
  { id: "BA1", name: "Capped Batters" },
  { id: "AR1", name: "Capped All-Rounders" },
  { id: "WK1", name: "Capped Wicket-Keepers" },
  { id: "FA1", name: "Capped Fast Bowlers" },
  { id: "SP1", name: "Capped Spin Bowlers" },
  { id: "UBA1", name: "Uncapped Batters" },
  { id: "UAR1", name: "Uncapped All-Rounders" },
  { id: "UWK1", name: "Uncapped Wicket-Keepers" },
  { id: "UFA1", name: "Uncapped Fast Bowlers" },
  { id: "USP1", name: "Uncapped Spin Bowlers" }
];

export const getDynamicSetCategory = (player) => {
  if (player.rating >= 88 || player.basePrice >= 2.0) return "M1";
  
  // Players with low rating and low base price are uncapped
  const isUncapped = player.basePrice <= 0.5 && player.rating < 80;
  const pre = isUncapped ? "U" : "";
  
  if (player.role === "BAT") return pre + "BA1";
  if (player.role === "WK") return pre + "WK1";
  if (player.role === "AR") return pre + "AR1";
  if (player.role === "BOWL" && player.traits?.some(t => t.includes("SPIN") || t.includes("MYSTERY"))) return pre + "SP1";
  
  return pre + "FA1"; // Default to Fast Bowler
};

// ─── CORE EVALUATION ENGINES ─────────────────────────────────────────────────

function evalBatter(batter, ms, fm, syn) {
  if (!batter) return { aggression: 1.0, risk: 1.0, rotation: 1.0 };
  const { wicketsDown, ballsRemaining, runsNeeded, targetScore, phase } = ms;
  let aggression = 1.0, risk = 1.0, rotation = 1.0;

  // Apply Trait Baselines
  if (getTraitLevel(batter, 'RUN_MACHINE') > 0)   { aggression *= 1.10; risk *= 0.85; rotation *= 1.15; }
  if (getTraitLevel(batter, 'ANCHOR') > 0)        { aggression *= 0.85; risk *= 0.60; rotation *= 1.20; }
  if (getTraitLevel(batter, 'PP_EXPLOSIVE') > 0 && phase === 'POWERPLAY') { aggression *= 1.40; risk *= 1.25; }
  if (getTraitLevel(batter, 'DEATH_FINISHER') > 0 && phase === 'DEATH')   { aggression *= 1.50; risk *= 1.30; }
  if (getTraitLevel(batter, 'STRIKE_ROTATOR') > 0) { rotation *= (1 + getTraitLevel(batter, 'STRIKE_ROTATOR') * 0.15); }

  // Hyper-aggressive powerplay: PP_EXPLOSIVE_3 or any PINCH_HITTER level
  if (phase === 'POWERPLAY' && (getTraitLevel(batter, 'PP_EXPLOSIVE') >= 3 || getTraitLevel(batter, 'PINCH_HITTER') >= 1)) {
    aggression *= 1.20; risk *= 1.15;
  }
  // Deep anchor profile: structural rotation, minimal risk
  if (getTraitLevel(batter, 'ANCHOR') >= 3) { rotation *= 1.18; risk *= 0.78; }

  if (wicketsDown > 4) { aggression *= 0.80; risk *= 0.70; } // Collapse protection

  // Chase pressure mechanics
  if (targetScore && runsNeeded > 0 && ballsRemaining > 0) {
    const rr = (runsNeeded / ballsRemaining) * 6;
    if (rr > 12)      { aggression *= 1.35; risk *= 1.30; }
    else if (rr > 10) { aggression *= 1.15; risk *= 1.15; }
    else if (rr < 7)  { aggression *= 0.90; risk *= 0.85; }
  }

  if ((batter.fatigue || 0) > 60) { aggression *= 0.88; risk *= 1.20; }
  // Dot-ball pressure: 3+ consecutive dots trigger forced aggression and elevated risk
  if ((ms.pressure || 0) >= 3) { aggression *= 1.15; risk *= 1.30; }
  if (fm)  aggression *= fm;
  if (syn) aggression *= 1.02;

  return { aggression, risk, rotation };
}

function evalBowler(bowler, phase, venue) {
  if (!bowler) return { strikePower: 1.0, control: 1.0 };
  let sp = 1.0, ctrl = 1.0;

  // Apply Trait Baselines
  const strikeLevel = getTraitLevel(bowler, 'STRIKE_BOWLER');
  const containerLevel = getTraitLevel(bowler, 'CONTAINER') || getTraitLevel(bowler, 'LINE_AND_LENGTH');
  
  if (strikeLevel > 0) { sp *= (1 + strikeLevel * 0.08); ctrl *= (1 - strikeLevel * 0.03); }
  if (containerLevel > 0) { sp *= (1 - containerLevel * 0.04); ctrl *= (1 + containerLevel * 0.10); }

  // New strict trait checking (removes subRole dependency)
  const isSpin = bowler.traits?.some(t => t.startsWith('SPIN') || t.startsWith('MYSTERY_WEAPON') || t.startsWith('SLOW_CUTTER'));
  const isPace = !isSpin; 
  
  const sv = venue || { paceMod: 1, spinMod: 1 };
  if (isPace) sp *= (sv.paceMod || 1);
  if (isSpin) ctrl *= (1 / Math.max(0.5, sv.spinMod || 1));

  if ((bowler.fatigue || 0) > 40) { sp *= 0.85; ctrl *= 1.15; }
  return { strikePower: sp, control: ctrl };
}

// ─── TACTICAL & RATING MATCHUP INTERCEPTOR ───────────────────────────────────

function resolveTraitAndRatingMatchups(batter, bowler, phase, tactics, ms) {
  let batMod = { aggression: 1.0, risk: 1.0, rotation: 1.0 };
  let bowlMod = { strike: 1.0, control: 1.0 };

  // 1. PURE SKILL DELTA (The Rating Gap)
  const batRating = batter.rating || 75;
  const bowlRating = bowler.rating || 75;
  const ratingDiff = Math.max(-25, Math.min(25, batRating - bowlRating)); 
  
  if (ratingDiff > 0) {
    // Batter is superior class
    batMod.aggression *= (1 + (ratingDiff * 0.01));
    batMod.risk *= Math.max(0.6, 1 - (ratingDiff * 0.015)); 
    batMod.rotation *= (1 + (ratingDiff * 0.02)); 
  } else if (ratingDiff < 0) {
    // Bowler is superior class
    bowlMod.strike *= (1 + (Math.abs(ratingDiff) * 0.015));
    bowlMod.control *= (1 + (Math.abs(ratingDiff) * 0.01));
  }

  // 2. DYNAMIC MATCHUP MODIFIERS (From Handoff)
  let strikeRateMod = 1.0;
  let wicketMod = 1.0;

  const batLevel = (trait) => getTraitLevel(batter, trait);
  const bowlLevel = (trait) => getTraitLevel(bowler, trait);

  // Short ball matchup
  if (batLevel("SHORT_BALL_VULNERABLE") > 0 && bowlLevel("SHORT_BALL_SPECIALIST") > 0) {
    strikeRateMod -= 0.05 * batLevel("SHORT_BALL_VULNERABLE");
    wicketMod     += 0.10 * bowlLevel("SHORT_BALL_SPECIALIST");
  }
  if (batLevel("SHORT_BALL_DOMINANT") > 0 && bowlLevel("SHORT_BALL_SPECIALIST") > 0) {
    strikeRateMod += 0.08 * batLevel("SHORT_BALL_DOMINANT");
    wicketMod     -= 0.05 * batLevel("SHORT_BALL_DOMINANT");
  }
  
  // Spin matchup
  const isSpinBowler = bowler.traits?.some(t => t.startsWith("SPIN") || t.startsWith("MYSTERY_WEAPON") || t.startsWith("SLOW_CUTTER") || t.startsWith("CONTAINER"));
  if (batLevel("SPIN_BASH") > 0 && (bowler.role === "BOWL" || bowler.role === "AR") && isSpinBowler) {
    strikeRateMod += 0.06 * batLevel("SPIN_BASH");
  }
  
  // Pace matchup
  if (batLevel("PACE_BASH") > 0 && bowler.traits?.some(t =>
      t.startsWith("SWING_PRODIGY") || t.startsWith("SHORT_BALL_SPECIALIST") || t.startsWith("YORKER"))) {
    strikeRateMod += 0.06 * batLevel("PACE_BASH");
  }

  // Death overs (16-20) specific modifiers
  if (phase === 'DEATH') {
    if (batLevel("DEATH_FINISHER") > 0) strikeRateMod += 0.04 * batLevel("DEATH_FINISHER");
    if (bowlLevel("YORKER_MACHINIST") > 0) strikeRateMod -= 0.04 * bowlLevel("YORKER_MACHINIST");
    if (bowlLevel("EXPENSIVE_DEATH") > 0) strikeRateMod += 0.08 * bowlLevel("EXPENSIVE_DEATH");
  }
  
  // Mystery weapon & Swing
  if (bowlLevel("MYSTERY_WEAPON") > 0) wicketMod += 0.05 * bowlLevel("MYSTERY_WEAPON");
  
  const swingLevel = bowlLevel("SWING_PRODIGY");
  if (swingLevel > 0 && phase === 'POWERPLAY') {
    wicketMod *= (1 + swingLevel * 0.08);
    strikeRateMod *= (1 - swingLevel * 0.04);
  }

  // Platoon angle: left-arm delivery creates awkward angle for opposite-handed batter
  const bowlerIsLeftArm = bowler.hand === 'L' || bowlLevel('LEFT_ARM') > 0;
  const batterIsLeftHanded = batter.hand === 'L';
  if (bowlerIsLeftArm && !batterIsLeftHanded) { wicketMod *= 1.08; strikeRateMod *= 0.94; }
  else if (!bowlerIsLeftArm && batterIsLeftHanded) { wicketMod *= 1.08; strikeRateMod *= 0.94; }

  // Map calculated modifiers to the engine's core variables
  batMod.aggression *= strikeRateMod;
  bowlMod.strike *= wicketMod;

  // 3. MANAGERIAL TACTICS LAYER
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

// ─── BALL RESOLUTION ─────────────────────────────────────────────────────────

function resolveBall(batter, bowler, venue, ms, tactics, fm, syn) {
  if (!batter || !bowler) return { runs: 1, wicket: false, fours: 0, sixes: 0 };
  
  const batBase = evalBatter(batter, ms, fm, syn);
  const bowlBase = evalBowler(bowler, ms.phase, venue);
  const traitMods = resolveTraitAndRatingMatchups(batter, bowler, ms.phase, tactics, ms);
  
  const finalBatAggression = batBase.aggression * traitMods.batMod.aggression;
  const finalBatRisk = batBase.risk * traitMods.batMod.risk;
  const finalBatRotation = batBase.rotation * traitMods.batMod.rotation;
  
  const finalBowlStrike = bowlBase.strikePower * traitMods.bowlMod.strike;
  const finalBowlControl = bowlBase.control * traitMods.bowlMod.control;

  // Base Mathematics
  const wktProb = 0.045 * (finalBatRisk / finalBowlControl) * finalBowlStrike;
  const boundaryProb = 0.180 * (finalBatAggression / finalBowlControl);
  
  // Strike Rotation calculation: Higher rotation means less dots, more 1s/2s
  const rotationEdge = (finalBatRotation - 1.0) * 0.15; 
  const dotProb = Math.max(0.10, 0.35 - rotationEdge + (finalBowlControl * 0.05));
  const singleProb = Math.max(0.20, 0.35 + rotationEdge);

  const seed = Math.random();
  let cumulative = 0;

  // 1. Wicket Check
  cumulative += wktProb;
  if (seed < cumulative) return { runs: 0, wicket: true, fours: 0, sixes: 0 };

  // 2. Boundary Check
  cumulative += boundaryProb;
  if (seed < cumulative) { 
    const six = Math.random() > 0.65; // 35% chance a boundary is a 6
    return { runs: six ? 6 : 4, wicket: false, fours: six ? 0 : 1, sixes: six ? 1 : 0 }; 
  }

  // 3. Dot Ball Check (Bowler wins the ball)
  cumulative += dotProb;
  if (seed < cumulative) return { runs: 0, wicket: false, fours: 0, sixes: 0 };

  // 4. Strike Rotation Check (Singles/Doubles/Threes)
  cumulative += singleProb;
  if (seed < cumulative) return { runs: 1, wicket: false, fours: 0, sixes: 0 };
  
  // Fallback: 2 runs
  return { runs: 2, wicket: false, fours: 0, sixes: 0 };
}

function pickBowler(bowlers, oversBowled, phase, tactics) {
  const elig = bowlers.filter(b => (oversBowled[b.id] || 0) < 4);
  if (!elig.length) return bowlers[0];
  const min = Math.min(...elig.map(b => oversBowled[b.id] || 0));
  const least = elig.filter(b => (oversBowled[b.id] || 0) === min);
  return least[Math.floor(Math.random() * least.length)];
}

// ─── INNINGS LOOP ────────────────────────────────────────────────────────────

function simulateInningsCore(batters, bowlers, venue, tactics, inningsNum, targetScore, conditions, fm, syn, pauseAt, resumeFrom) {
  const bats = batters.filter(Boolean), bwls = bowlers.filter(Boolean);
  if (!bats.length || !bwls.length) return { runs: 130, wickets: 10, overs: 20, playerStats: [], bowlerStats: [], paused: false };
  
  let runs = resumeFrom?.runs || 0, wickets = resumeFrom?.wickets || 0, ballsBowled = resumeFrom?.ballsBowled || 0;
  let si = resumeFrom?.strikerIdx || 0, nsi = resumeFrom?.nonStrikerIdx || 1;
  const ob = resumeFrom?.oversBowled || {};
  const pStats = resumeFrom?.playerStats || bats.map(p => ({ id: p.id, name: p.name, runs: 0, balls: 0, fours: 0, sixes: 0, dismissed: false, sr: 0 }));
  const bStats = resumeFrom?.bowlerStats || bwls.map(p => ({ id: p.id, name: p.name, overs: 0, runs: 0, wickets: 0, economy: 0 }));
  const startOver = resumeFrom ? Math.floor(ballsBowled / 6) : 0;
  const batterDots = {}; // consecutive dot-ball counter per batter id

  for (let over = startOver; over < 20 && wickets < 10; over++) {
    if (pauseAt !== null && over === pauseAt) {
      return { runs, wickets, ballsBowled, overs: parseFloat((ballsBowled / 6).toFixed(1)), pStats, bStats, si, nsi, ob, paused: true };
    }
    if (targetScore !== null && runs >= targetScore) break;
    
    const phase = over < 6 ? 'POWERPLAY' : over >= 16 ? 'DEATH' : 'MIDDLE';
    const wv = applyWeather(venue || { paceMod: 1, spinMod: 1 }, conditions, over, inningsNum);
    const ab = pickBowler(bwls, ob, phase, tactics) || bwls[0];
    const bStat = bStats.find(b => b.id === ab.id) || bStats[0];
    ob[ab.id] = (ob[ab.id] || 0) + 1;

    for (let ball = 0; ball < 6 && wickets < 10; ball++) {
      if (targetScore !== null && runs >= targetScore) break;
      if (si >= bats.length) break;
      ballsBowled++;
      const striker = bats[si]; if (!striker) break;
      
      const ms = { phase, over, wicketsDown: wickets, ballsRemaining: 120 - ballsBowled, runsNeeded: targetScore !== null ? targetScore - runs : 0, targetScore, pressure: batterDots[striker.id] || 0 };
      const out = resolveBall(striker, ab, wv, ms, tactics, fm, syn);

      const sStat = pStats.find(s => s.id === striker.id);
      if (sStat) sStat.balls++;
      if (bStat) bStat.runs += out.runs;

      if (out.wicket) {
        batterDots[striker.id] = 0;
        wickets++; if (sStat) sStat.dismissed = true; if (bStat) bStat.wickets++;
        si = Math.max(si, nsi) + 1;
      } else {
        // Track consecutive dots; any scoring ball resets the counter
        batterDots[striker.id] = (out.runs === 0) ? (batterDots[striker.id] || 0) + 1 : 0;
        runs += out.runs;
        if (sStat) { sStat.runs += out.runs; sStat.fours += out.fours; sStat.sixes += out.sixes; }
        if (out.runs % 2 === 1) { let t = si; si = nsi; nsi = t; }
      }
    }
    { let t = si; si = nsi; nsi = t; } // Swap at end of over
    if (bStat) { bStat.overs = parseFloat((bStat.overs + 1).toFixed(1)); bStat.economy = bStat.overs > 0 ? parseFloat((bStat.runs / bStat.overs).toFixed(2)) : 0; }
  }
  pStats.forEach(s => { s.sr = s.balls > 0 ? parseFloat(((s.runs / s.balls) * 100).toFixed(1)) : 0; });
  return { runs, wickets, ballsBowled, overs: parseFloat((ballsBowled / 6).toFixed(1)), pStats, bStats, paused: false };
}

export function simulateInnings(bat, bowl, venue, tactics, inningsNum, target = null) {
  const r = simulateInningsCore(bat, bowl, venue, tactics, inningsNum, target, 'Clear', 1.0, false, null, null);
  return { ...r, playerStats: r.pStats || [], bowlerStats: r.bStats || [] };
}

// ─── CAMPAIGN MANAGEMENT WRAPPERS ────────────────────────────────────────────

export function preMatchFitnessCheck(squad, batXI, bowlXI) {
  const playing = new Set([...(batXI || []), ...(bowlXI || [])]);
  const events = [];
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
  const playing = new Set([...(batXI || []), ...(bowlXI || [])]);
  const hasLeader = (squad || []).some(p =>
    playing.has(p.id) && (getTraitLevel(p, 'LEADERSHIP') > 0 || getTraitLevel(p, 'CAPTAIN_MATERIAL') > 0)
  );
  const gain = hasLeader ? 10 : 15, recover = 20;
  return (squad || []).map(p => ({ ...p, fatigue: playing.has(p.id) ? Math.min(100, (p.fatigue || 0) + gain) : Math.max(0, (p.fatigue || 0) - recover) }));
}

export function computeFormMultiplier(results) {
  if (!results?.length) return 1.0;
  const last3 = results.slice(-3);
  const wins = last3.filter(r => r === 'won').length;
  if (wins >= 3) return 1.10; if (wins === 2) return 1.05; if (wins === 0) return 0.90;
  return 1.0;
}

export function simulateFullMatch(mySquad, oppTeam, allSquads, tactics, venue, opts = {}) {
  const { conditions = 'Clear', formMultiplier = 1.0, synergyBonus = false } = opts;
  const sv = venue || { paceMod: 1, spinMod: 1, name: 'Unknown', parScore: 175 };
  
  const pad = (xi, full) => {
    const ps = xi.map(id => (full || []).find(p => p.id === id)).filter(Boolean);
    if (ps.length >= 11) return ps.slice(0, 11);
    const ex = (full || []).filter(p => !ps.find(x => x.id === p.id));
    return [...ps, ...ex].slice(0, 11);
  };
  
  const batIds = tactics?.batXI || [], bowlIds = tactics?.bowlXI || [];
  const myBat = pad(batIds, mySquad), myBowl = pad(bowlIds, mySquad);
  const oppSq = (allSquads?.[oppTeam] || []).filter(Boolean);
  const oppBat = oppSq.slice(0, 11), oppBowl = oppSq.slice(0, 11);
  
  const tossWon = Math.random() > 0.5;
  const userBatsFirst = tossWon ? (tactics?.toss === 'bat') : (tactics?.toss !== 'bat');
  const mentorInXI = (userBatsFirst ? myBat : myBowl).some(p => getTraitLevel(p, 'LEADERSHIP') > 0 || getTraitLevel(p, 'CAPTAIN_MATERIAL') > 0);

  let i1Bat, i1Bowl, i2Bat, i2Bowl;
  if (userBatsFirst) { i1Bat = myBat; i1Bowl = oppBowl; i2Bat = oppBat; i2Bowl = myBowl; }
  else               { i1Bat = oppBat; i1Bowl = myBowl; i2Bat = myBat;  i2Bowl = oppBowl; }

  const inn1raw = simulateInningsCore(i1Bat, i1Bowl, sv, userBatsFirst ? null : tactics, 1, null, conditions, formMultiplier, synergyBonus, null, null);
  const inn1 = { ...inn1raw, playerStats: inn1raw.pStats || [], bowlerStats: inn1raw.bStats || [] };

  return {
    paused: true, pausedAt: 'between_innings', completedInn1: inn1, inn1Target: inn1.runs + 1,
    i2Bat, i2Bowl, userBatsFirst, tossWon, conditions, formMultiplier, synergyBonus, mentorInXI, oppTeam,
    tossDetails: `${tossWon ? 'You' : oppTeam} won the toss. ${userBatsFirst ? 'Batting' : 'Bowling'} first.`,
  };
}

export function resumeMatch(pausedState, timeoutTactic, updatedTactics) {
  const { completedInn1, inn1Target, i2Bat, i2Bowl, userBatsFirst, tossWon, conditions, formMultiplier, synergyBonus, mentorInXI, oppTeam } = pausedState;
  const tacs = updatedTactics || {};
  if (timeoutTactic) tacs._timeoutTactic = timeoutTactic;
  
  const inn2raw = simulateInningsCore(i2Bat, i2Bowl, {}, userBatsFirst ? tacs : null, 2, inn1Target, conditions, formMultiplier, synergyBonus, null, null);
  const inn2 = { ...inn2raw, playerStats: inn2raw.pStats || [], bowlerStats: inn2raw.bStats || [] };
  
  return buildResult(completedInn1, inn2, userBatsFirst, tossWon, oppTeam || '???', mentorInXI);
}

function buildResult(inn1, inn2, userBatsFirst, tossWon, oppTeam, mentorInXI) {
  const uInn = userBatsFirst ? inn1 : inn2, oInn = userBatsFirst ? inn2 : inn1;
  const userWon = uInn.runs > oInn.runs || (uInn.runs === oInn.runs && !userBatsFirst && inn2.wickets < 10);
  
  let margin;
  if (userBatsFirst) margin = userWon ? `Won by ${uInn.runs - oInn.runs} runs` : `Lost by ${10 - oInn.wickets} wickets`;
  else               margin = userWon ? `Won by ${10 - uInn.wickets} wickets` : `Lost by ${oInn.runs - uInn.runs} runs`;
  
  const allPerf = [
    ...(uInn.playerStats || []).map(p => ({ name: p.name, pts: p.runs + (p.runs > 50 ? 20 : 0) + (p.sixes || 0) * 3 })),
    ...(uInn.bowlerStats || []).map(b => ({ name: b.name, pts: b.wickets * 25 + Math.max(0, 24 - b.runs) })),
  ].sort((a, b) => b.pts - a.pts);
  
  return {
    paused: false, won: userWon, resultText: margin, manOfTheMatch: allPerf[0]?.name || 'N/A',
    tossDetails: `${tossWon ? 'You' : oppTeam} won the toss. ${userBatsFirst ? 'Batting' : 'Bowling'} first.`,
    userScore: `${uInn.runs}/${uInn.wickets} (${uInn.overs})`, oppScore: `${oInn.runs}/${oInn.wickets} (${oInn.overs})`,
    userCard: uInn.playerStats || [], userBowlingCard: uInn.bowlerStats || [],
    oppCard: oInn.playerStats || [], oppBowlingCard: oInn.bowlerStats || [],
    inn1, inn2, userBatsFirst, mentorInXI,
  };
}

export function simulateLeagueStageBackplane(schedule, standings, myTeam, allSquads) {
  let upd = [...standings];
  schedule.forEach(m => {
    if (m.result) return;
    const t1r = Math.floor(Math.random() * 75) + 140, t2r = Math.floor(Math.random() * 72) + 138;
    const t1Won = t1r > t2r;
    upd = upd.map(row => {
      if (row.team === myTeam)     return { ...row, played: row.played + 1, won: row.won + (t1Won ? 1 : 0), lost: row.lost + (t1Won ? 0 : 1), pts: row.pts + (t1Won ? 2 : 0), nrr: parseFloat(((row.nrr || 0) + (Math.random() * 0.2 - 0.1)).toFixed(3)) };
      if (row.team === m.opponent) return { ...row, played: row.played + 1, won: row.won + (!t1Won ? 1 : 0), lost: row.lost + (!t1Won ? 0 : 1), pts: row.pts + (!t1Won ? 2 : 0), nrr: parseFloat(((row.nrr || 0) + (Math.random() * 0.2 - 0.1)).toFixed(3)) };
      return row;
    });
    m.result = t1Won ? 'won' : 'lost';
    m.scoreDisplay = `${t1r}/6 vs ${t2r}/8`;
  });
  upd = upd.map(row => {
    const gap = 14 - row.played; let vw = 0;
    for (let i = 0; i < gap; i++) if (Math.random() > 0.5) vw++;
    return { ...row, played: 14, won: row.won + vw, lost: row.lost + (gap - vw), pts: row.pts + (vw * 2) };
  });
  return { updatedStandings: upd, updatedSchedule: schedule };
}