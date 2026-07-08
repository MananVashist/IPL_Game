// gen_tactics.mjs — merge authored SPECIFIC profiles with generated ARCHETYPE
// fallbacks so every squad player has a tactical profile. Canonicalises every
// engineTacticTrigger to the approved 13. Writes src/data/tactics_db.json.
import fs from 'fs';
const AUTHORED = 'src/data/tactics_authored.json';
const OUT = 'src/data/tactics_db.json';

// ── the approved canonical taxonomy (13) ──────────────────────────────────────
const CANON = new Set([
  // bowling plans vs a batter
  'FOURTH_STUMP_PACE','FULL_SWINGING_NEW_BALL','HARD_LENGTH_PACE','SPIN_CHOKE',
  'CRAMP_FOR_ROOM','LEG_SPIN_TRAP','WIDE_YORKERS',
  // batting plans vs a bowler
  'DEFEND_AND_SURVIVE','SEE_OFF_NEW_BALL','MILK_DONT_SLOG','DEFEND_MYSTERY_SPIN',
  'ATTACK_WHEN_WIDE','TARGET_WEAK_PHASE',
]);
// map the raw batch-1 triggers onto the canonical 13
const NORM = {
  PACE_THROUGH_MIDDLE:'HARD_LENGTH_PACE', SHORT_BALL_TEST:'HARD_LENGTH_PACE',
  SEE_OFF_PACE:'SEE_OFF_NEW_BALL',
  TARGET_IN_MIDDLE:'TARGET_WEAK_PHASE', TARGET_AT_DEATH:'TARGET_WEAK_PHASE',
  TARGET_WHEN_SWING_GONE:'TARGET_WEAK_PHASE', ATTACK_FULL_BALL:'TARGET_WEAK_PHASE',
  SPIN_START_THEN_WIDE_YORKER:'WIDE_YORKERS',
};
const canon = t => NORM[t] || t;

// ── archetype templates (honest, generic language) ────────────────────────────
const T = {
  FOURTH_STUMP_PACE: {
    s:'Positive top-order stroke-maker who scores square of the wicket and down the ground when given width or length.',
    w:'Can be drawn into the drive and tied down by disciplined away-seam on a fourth-stump line early.',
    p:'Generic top-order plan: deny width, attack the fourth stump with away-seam and build scoreboard pressure before he is set.' },
  HARD_LENGTH_PACE: {
    s:'Aggressive middle-order striker who scores freely against spin and hits pace on the up.',
    w:'Hurried by genuine short-of-a-length pace banged into the body before he is set.',
    p:'Generic aggressor plan: attack with hard-length pace into the body and cramp him for room; keep spin away.' },
  SPIN_CHOKE: {
    s:'Powerful striker of pace, especially down the ground and through the leg side.',
    w:'Less assured against quality spin gripping the surface through the middle overs.',
    p:'Generic pace-lover plan: bowl spin through the middle with the field back and force the risk against the turn.' },
  WIDE_YORKERS: {
    s:'Lower-order power hitter who clears the ropes against pace in the death overs.',
    w:'Can be tied down early and denied by wide yorkers and cramped lines at the death.',
    p:'Generic finisher plan: spin on arrival to keep him quiet, then wide yorkers outside off at the death.' },
  MILK_DONT_SLOG: {
    s:'Economical spinner who builds pressure and picks up wickets through the middle overs.',
    w:'Can be milked for singles by patient batters using their feet; hittable when the length drifts.',
    p:'Generic spinner plan: rotate strike and use your feet rather than slogging against the turn.' },
  DEFEND_MYSTERY_SPIN: {
    s:'Deceptive mystery spinner with variations that are hard to read from the hand.',
    w:'Can be milked when played off the pitch; his length drifts under sustained attack.',
    p:'Generic mystery-spin plan: play him off the pitch, rotate strike and refuse the big shot.' },
  SEE_OFF_NEW_BALL: {
    s:'New-ball seamer who moves it and hunts early wickets in the powerplay.',
    w:'Threat drops once the ball is old; hittable in the middle and death on flat decks.',
    p:'Generic new-ball plan: respect the moving new ball for a couple of overs, then attack once it is old.' },
  TARGET_WEAK_PHASE: {
    s:'Skilful variation bowler who bowls to clear plans in the back overs.',
    w:'Medium pace and readable lengths make him hittable in his weaker phase.',
    p:'Generic variation-bowler plan: get set, read the slower ball and attack his hittable phase.' },
  ATTACK_WHEN_WIDE: {
    s:'Genuinely quick bowler who bangs a hard length and hurries batters with raw pace.',
    w:'Expensive when he sprays it wide or short; his pace can be used against him.',
    p:'Generic express-pace plan: ride the pace and punish anything wide or over-pitched.' },
};

const has = (tr, k) => (tr || []).some(t => t.startsWith(k));
function bowlType(p) {
  // Every bowler's metrics carry all 10 sub-attributes, so compare the two
  // *signature* skills directly: turn (spin) vs swing (pace). MYSTERY_WEAPON
  // forces spin; slow-cutter is a pace skill and is NOT a spin signal.
  if (has(p.traits,'MYSTERY_WEAPON')) return 'SPIN';
  const b = p.metrics && p.metrics.bowling;
  if (!b) return 'PACE';
  return (b.turn||0) > (b.swing||0) ? 'SPIN' : 'PACE';
}
function pickTrigger(p) {
  const tr = p.traits || [];
  if (p.role === 'BOWL') {
    if (bowlType(p) === 'SPIN') return has(tr,'MYSTERY') ? 'DEFEND_MYSTERY_SPIN' : 'MILK_DONT_SLOG';
    if (has(tr,'SWING_PRODIGY') || has(tr,'SWING')) return 'SEE_OFF_NEW_BALL';
    if (has(tr,'YORKER') || has(tr,'SLOW_CUTTER') || has(tr,'EXPENSIVE_DEATH') || has(tr,'CONTAINER')) return 'TARGET_WEAK_PHASE';
    if (has(tr,'STRIKE_BOWLER')) return 'ATTACK_WHEN_WIDE';
    return 'SEE_OFF_NEW_BALL';
  }
  if (p.role === 'AR') {
    if (bowlType(p) === 'SPIN') return has(tr,'MYSTERY') ? 'DEFEND_MYSTERY_SPIN' : 'MILK_DONT_SLOG';
    // seam-bowling / batting AR: treat as a power hitter unless clearly a new-ball bowler
    if (has(tr,'SWING_PRODIGY')) return 'SEE_OFF_NEW_BALL';
    if (has(tr,'DEATH_FINISHER') || has(tr,'PINCH_HITTER') || has(tr,'CAMEO')) return 'WIDE_YORKERS';
    return 'HARD_LENGTH_PACE';
  }
  // BAT / WK
  if (has(tr,'SHORT_BALL_VULNERABLE')) return 'HARD_LENGTH_PACE';
  if (has(tr,'DEATH_FINISHER') || has(tr,'PINCH_HITTER')) return 'WIDE_YORKERS';
  if (has(tr,'SPIN_BASH')) return 'HARD_LENGTH_PACE';
  if (has(tr,'PACE_BASH')) return 'SPIN_CHOKE';
  return 'FOURTH_STUMP_PACE';
}

const Data = await import('../src/Data.js');
const authored = JSON.parse(fs.readFileSync(AUTHORED,'utf8'))
  .map(d => ({ ...d, oppositionPlan: { ...d.oppositionPlan, engineTacticTrigger: canon(d.oppositionPlan.engineTacticTrigger) } }));
const have = new Set(authored.map(d => d.playerId));

const generated = [];
for (const team in Data.SQUADS_BASE_DATA) {
  for (const p of Data.SQUADS_BASE_DATA[team]) {
    if (have.has(p.id)) continue;
    const trig = pickTrigger(p);
    const t = T[trig];
    generated.push({
      playerId: p.id, name: p.name, role: p.role, profileType: 'ARCHETYPE',
      strengths: t.s, weaknesses: t.w,
      oppositionPlan: { engineTacticTrigger: trig, description: t.p },
    });
  }
}

const all = [...authored, ...generated];
// validate
const bad = all.filter(d => !CANON.has(d.oppositionPlan.engineTacticTrigger));
if (bad.length) { console.error('NON-CANONICAL triggers:', bad.map(b=>b.oppositionPlan.engineTacticTrigger)); process.exit(1); }
fs.writeFileSync(OUT, JSON.stringify(all, null, 2) + '\n');
const spec = all.filter(d=>d.profileType==='SPECIFIC').length;
console.log(`wrote ${OUT}: ${all.length} profiles (${spec} SPECIFIC, ${all.length-spec} ARCHETYPE)`);
const freq = {}; for (const d of all) { const k=d.oppositionPlan.engineTacticTrigger; freq[k]=(freq[k]||0)+1; }
console.log('triggers used:', Object.keys(freq).length);
Object.entries(freq).sort((a,b)=>b[1]-a[1]).forEach(([k,v])=>console.log('  '+String(v).padStart(3),k));
