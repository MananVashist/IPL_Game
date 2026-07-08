// src/MatchComponents.jsx
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { TEAM_META } from './Data';
import { getMetricSafe } from './EngineUtils';

const cr = n => `₹${Number(n || 0).toFixed(2)}Cr`;

// ─── MATCHDAY TACTICS UI ─────────────────────────────────────────────────────
// ─── TRAIT MATCHUP HELPERS ───────────────────────────────────────────────────
const TRAIT_COUNTERS = {
  SHORT_BALL_VULNERABLE: { counter: 'SHORT_BALL_SPECIALIST', tip: 'Bowl short — exploits this weakness' },
  SPIN_BASH:             { counter: null,                     tip: 'Avoid spin — batter dominates spinners' },
  PACE_BASH:             { counter: null,                     tip: 'Avoid pace — batter dominates pacers' },
  ANCHOR:                { counter: 'MYSTERY_WEAPON',         tip: 'Use mystery weapon — unsettles anchors' },
  PP_EXPLOSIVE:          { counter: 'SWING_PRODIGY',          tip: 'New ball swing in PP — limits explosiveness' },
  DEATH_FINISHER:        { counter: 'YORKER_MACHINIST',       tip: 'Yorkers at death — neutralises finisher' },
  CAMEO_SPECIALIST:      { counter: 'CONTAINER',              tip: 'Container bowler — dries up quick cameos' },
};

function getTraitLevelLocal(player, prefix) {
  if (!player?.traits) return 0;
  const t = player.traits.find(x => x.startsWith(prefix));
  return t ? (parseInt(t.split('_').pop(), 10) || 0) : 0;
}

const BOWLING_TYPES = [
  { id: 'spin',       label: 'Spin',       desc: 'Off-spin, leg-spin, mystery' },
  { id: 'pace',       label: 'Pace',       desc: 'Fast bowlers, swing' },
  { id: 'short_ball', label: 'Short Ball', desc: 'Bouncers, short-pitched' },
  { id: 'yorker',     label: 'Yorkers',    desc: 'Full-length, death overs' },
  { id: 'container',  label: 'Container',  desc: 'Dry up runs, line & length' },
];

// Batter defence metric → { instruction type, the bowling metric that exploits it, label }
const WEAKNESS_MAP = {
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
// A batter's single biggest weakness (lowest defence metric).
function weakestDefence(batter) {
  let worst = null;
  for (const key in WEAKNESS_MAP) {
    const v = getMetricSafe(batter, key);
    if (worst === null || v < worst.value) worst = { key, value: v, ...WEAKNESS_MAP[key] };
  }
  return worst;
}
// Rank our bowlers for exploiting a given weakness (highest matching bowling metric).
function bowlersFor(weakness, myBowlers) {
  return [...myBowlers]
    .map(b => ({ bowler: b, value: getMetricSafe(b, weakness.bowlMetric) }))
    .sort((a, b) => b.value - a.value);
}
const isBowlerRole = p => p.role === 'BOWL' || p.role === 'AR';
const isBatterRole = p => p.role === 'BAT' || p.role === 'WK' || p.role === 'AR';

// ─── MATCHUP PLANNER (side-by-side) ──────────────────────────────────────────
// LEFT: our attack vs their batting — per opposition batter, their weakness + a
//   recommended bowler to bring on (assignable). RIGHT: their attack vs our
//   batting — scouting, which of their bowlers threatens each of our batters.
function MatchupPlanner({ myXI, oppSquad, matchupTargets, onUpdate }) {
  const myBowlers  = (myXI || []).filter(isBowlerRole);
  const oppBatters = useMemo(() => (oppSquad || []).filter(isBatterRole).sort((a, b) => (b.rating || 60) - (a.rating || 60)).slice(0, 7), [oppSquad]);
  const oppBowlers = useMemo(() => (oppSquad || []).filter(isBowlerRole), [oppSquad]);
  const myBatters  = (myXI || []).filter(isBatterRole);

  const assignedFor = (bid) => matchupTargets.find(t => t.batterId === bid);
  const assign = (batter, bowlerId, type) => {
    const bowler = myBowlers.find(b => b.id === bowlerId);
    const next = matchupTargets.filter(t => t.batterId !== batter.id);
    onUpdate([...next, { batterId: batter.id, batterName: batter.name, bowlerId, bowlerName: bowler?.name, bowlingType: type }]);
  };
  const clear = (bid) => onUpdate(matchupTargets.filter(t => t.batterId !== bid));

  const colStyle = { flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 8 };
  const head = (t) => <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: 0.5, textTransform: 'uppercase', color: 'var(--text3)' }}>{t}</div>;
  const sel  = { padding: '5px 8px', borderRadius: 6, background: 'var(--surface2)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: 11, fontWeight: 700, outline: 'none', cursor: 'pointer' };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
      {/* LEFT — our attack vs their batting */}
      <div style={colStyle}>
        {head('Our attack → their batting')}
        {oppBatters.map(bat => {
          const w = weakestDefence(bat);
          const ranked = bowlersFor(w, myBowlers);
          const rec = ranked[0];
          const cur = assignedFor(bat.id);
          const chosen = cur?.bowlerId || rec?.bowler?.id || '';
          return (
            <div key={bat.id} style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--surface2)', border: `1px solid ${cur ? 'var(--brand)' : 'var(--border)'}` }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                <span style={{ fontWeight: 800, fontSize: 13 }}>{bat.overseas && '✈️ '}{bat.name}</span>
                <span style={{ fontSize: 10, color: 'var(--text3)' }}>R{bat.rating}</span>
                <span style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--red)', fontWeight: 800 }}>⚠ {w.label} {w.value}/10</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                <span style={{ fontSize: 10, color: 'var(--text3)' }}>Bring on</span>
                <select value={chosen} onChange={e => assign(bat, e.target.value, w.type)} style={{ ...sel, flex: 1 }}>
                  {ranked.map(({ bowler, value }) => (
                    <option key={bowler.id} value={bowler.id}>{bowler.name} ({w.label} {value}/10)</option>
                  ))}
                </select>
                {cur
                  ? <button onClick={() => clear(bat.id)} style={{ ...sel, background: 'var(--brand)', color: '#000', border: 'none', fontWeight: 900 }}>✓ SET</button>
                  : <button onClick={() => assign(bat, chosen, w.type)} disabled={!rec} style={{ ...sel, background: 'transparent', color: 'var(--brand)', border: '1px solid var(--brand)' }}>ASSIGN</button>}
              </div>
              {rec && !cur && <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 4 }}>Suggested: {rec.bowler.name} — {w.label.toLowerCase()} vs their {w.value}/10</div>}
            </div>
          );
        })}
        {myBowlers.length === 0 && <div style={{ fontSize: 11, color: 'var(--text3)', fontStyle: 'italic' }}>Pick your XI first to see matchups.</div>}
      </div>

      {/* RIGHT — their attack vs our batting (scouting, read-only) */}
      <div style={colStyle}>
        {head('Their attack → our batting')}
        {myBatters.map(bat => {
          const w = weakestDefence(bat);
          const threat = bowlersFor(w, oppBowlers)[0];
          return (
            <div key={bat.id} style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--surface2)', border: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                <span style={{ fontWeight: 800, fontSize: 13 }}>{bat.overseas && '✈️ '}{bat.name}</span>
                <span style={{ fontSize: 10, color: 'var(--text3)' }}>R{bat.rating}</span>
                <span style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--amber)', fontWeight: 800 }}>⚠ {w.label} {w.value}/10</span>
              </div>
              {threat && threat.value >= 6
                ? <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 4 }}>Watch {threat.bowler.name} — {w.label.toLowerCase()} {threat.value}/10 vs your {w.value}/10</div>
                : <div style={{ fontSize: 10, color: 'var(--green)', marginTop: 4 }}>No standout threat to this weakness</div>}
            </div>
          );
        })}
        {myBatters.length === 0 && <div style={{ fontSize: 11, color: 'var(--text3)', fontStyle: 'italic' }}>Pick your XI first.</div>}
      </div>
    </div>
  );
}

// ─── TOSS DECISION ANALYSIS ──────────────────────────────────────────────────

/**
 * Derive batting-first vs bowling-first pros/cons with named player examples.
 * Returns { batFirstPros, batFirstCons, bowlFirstPros, bowlFirstCons, recommendation }
 */
function deriveTossRecos(conditions, mySquad, oppSquad, venue) {
  const batFirstPros = [], batFirstCons = [];
  const bowlFirstPros = [], bowlFirstCons = [];

  // ── Conditions ──
  if (conditions === 'Overcast') {
    bowlFirstPros.push('Overcast skies favour the new ball — bowl first and let your swing bowlers exploit it.');
    batFirstCons.push('Swing movement under cloud cover makes the powerplay risky with the bat.');
  } else if (conditions === 'Heavy Dew') {
    bowlFirstPros.push('Dew will set in by the second innings, killing opposition spin and making the chase easier.');
    batFirstCons.push('Defending a total under dew is hard — your spinners lose grip just when you need wickets.');
  } else {
    batFirstPros.push('Clear skies, true pitch — conditions are good for batting first and posting a total.');
    bowlFirstCons.push('No real assistance for bowlers in clear conditions — any total looks gettable.');
  }

  // ── Opposition pace threats (hurt batting first in PP) ──
  const oppSwing = (oppSquad || []).filter(p => getTraitLevelLocal(p, 'SWING_PRODIGY') >= 3);
  if (oppSwing.length >= 1) {
    batFirstCons.push(`${oppSwing.map(p => p.name).slice(0, 2).join(' & ')} will look to swing the new ball early — risky start if you bat first.`);
    bowlFirstPros.push(`Bowling first lets ${oppSwing[0].name} attack their top order instead of yours.`);
  }

  // ── My finishers (favour chasing) ──
  const myFinishers = (mySquad || []).filter(p => getTraitLevelLocal(p, 'DEATH_FINISHER') >= 3);
  if (myFinishers.length >= 1) {
    bowlFirstPros.push(`${myFinishers.map(p => p.name).slice(0, 2).join(' & ')} thrive chasing under pressure — a clear target plays to their strength.`);
  }

  // ── My death bowling (favour defending) ──
  const myYorkers = (mySquad || []).filter(p => getTraitLevelLocal(p, 'YORKER_MACHINIST') >= 3);
  if (myYorkers.length >= 1) {
    batFirstPros.push(`${myYorkers[0].name}'s yorkers at the death give you a defendable total if you set one.`);
  }

  // ── Opposition finishers (dangerous to defend against) ──
  const oppFinishers = (oppSquad || []).filter(p => getTraitLevelLocal(p, 'DEATH_FINISHER') >= 3);
  if (oppFinishers.length >= 1) {
    batFirstCons.push(`${oppFinishers[0].name} can finish a chase against you — a small total won't be safe.`);
  }

  // ── Venue par score ──
  if (venue?.parScore) {
    if (venue.parScore >= 185) {
      batFirstPros.push(`${venue.name} averages ${venue.parScore} — big totals are achievable here.`);
      bowlFirstCons.push(`High-scoring ground — any total the opposition sets is likely gettable.`);
    } else if (venue.parScore <= 168) {
      bowlFirstPros.push(`${venue.name} is bowler-friendly (avg ${venue.parScore}) — restrict and chase down a modest target.`);
      batFirstCons.push(`Low-scoring ground — posting a genuinely defendable total is harder than it looks.`);
    }
  }

  // ── Score and recommend ──
  const batScore  = batFirstPros.length  - batFirstCons.length;
  const bowlScore = bowlFirstPros.length - bowlFirstCons.length;
  const recommendation = bowlScore >= batScore ? 'bowl' : 'bat';

  return {
    batFirstPros:  batFirstPros.slice(0, 3),
    batFirstCons:  batFirstCons.slice(0, 3),
    bowlFirstPros: bowlFirstPros.slice(0, 3),
    bowlFirstCons: bowlFirstCons.slice(0, 3),
    recommendation,
  };
}

function TossDecisionOverlay({ tossResult, conditions, mySquad, oppSquad, venue, opponent, onChoose }) {
  const recos = useMemo(
    () => deriveTossRecos(conditions, mySquad, oppSquad, venue),
    [conditions, mySquad, oppSquad, venue]
  );

  if (!tossResult.userWon) {
    // Opponent won the toss — no choice, just inform
    return (
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.90)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
        <div className="card" style={{ maxWidth: 440, width: '90vw', textAlign: 'center', padding: '36px 28px', margin: 0 }}>
          <div style={{ fontSize: 48, marginBottom: 10 }}>😔</div>
          <div className="display" style={{ fontSize: 26, fontWeight: 900, marginBottom: 6 }}>Toss Lost</div>
          <div style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 16 }}>
            {opponent} won the toss and chose to {tossResult.userBatsFirst ? 'bowl' : 'bat'} first. You are {tossResult.userBatsFirst ? 'batting' : 'bowling'}.
          </div>
          <PitchConditionsCard conditions={conditions} toss userWonToss={false} userBatsFirst={tossResult.userBatsFirst} />
          <button className="btn btn-primary btn-full" style={{ height: 50, fontSize: 14, marginTop: 16 }} onClick={() => onChoose(tossResult.userBatsFirst)}>
            {tossResult.userBatsFirst ? '🏏 BATTING ORDER →' : '🎳 BOWLING PLAN →'}
          </button>
        </div>
      </div>
    );
  }

  // User won the toss — show pros/cons and let them choose
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 16, overflowY: 'auto' }}>
      <div className="card" style={{ maxWidth: 760, width: '100%', padding: '32px 28px', margin: 'auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div style={{ fontSize: 44 }}>🎯</div>
          <div className="display" style={{ fontSize: 28, fontWeight: 900, color: 'var(--brand)' }}>Toss Won!</div>
          <div style={{ fontSize: 13, color: 'var(--text3)', marginTop: 4 }}>You get to choose — what's your call?</div>
        </div>

        <div style={{ marginBottom: 18 }}>
          <PitchConditionsCard conditions={conditions} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 18 }}>
          {/* BAT FIRST column */}
          <div style={{ borderRadius: 12, border: `2px solid ${recos.recommendation === 'bat' ? 'var(--brand)' : 'var(--border)'}`, padding: 16, background: recos.recommendation === 'bat' ? 'var(--brand-dim)' : 'var(--surface2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
              <span style={{ fontSize: 18 }}>🏏</span>
              <span className="display" style={{ fontSize: 16 }}>Bat First</span>
              {recos.recommendation === 'bat' && <span style={{ fontSize: 9, fontWeight: 800, background: 'var(--brand)', color: '#000', padding: '2px 6px', borderRadius: 4, marginLeft: 'auto' }}>RECOMMENDED</span>}
            </div>
            {recos.batFirstPros.map((p, i) => (
              <div key={`p${i}`} style={{ display: 'flex', gap: 6, fontSize: 11, color: 'var(--text2)', marginBottom: 6, lineHeight: 1.5 }}>
                <span style={{ color: 'var(--brand)', flexShrink: 0 }}>✦</span><span>{p}</span>
              </div>
            ))}
            {recos.batFirstCons.map((c, i) => (
              <div key={`c${i}`} style={{ display: 'flex', gap: 6, fontSize: 11, color: 'var(--text2)', marginBottom: 6, lineHeight: 1.5 }}>
                <span style={{ color: 'var(--red)', flexShrink: 0 }}>⚠</span><span>{c}</span>
              </div>
            ))}
          </div>

          {/* BOWL FIRST column */}
          <div style={{ borderRadius: 12, border: `2px solid ${recos.recommendation === 'bowl' ? 'var(--brand)' : 'var(--border)'}`, padding: 16, background: recos.recommendation === 'bowl' ? 'var(--brand-dim)' : 'var(--surface2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
              <span style={{ fontSize: 18 }}>🎳</span>
              <span className="display" style={{ fontSize: 16 }}>Bowl First</span>
              {recos.recommendation === 'bowl' && <span style={{ fontSize: 9, fontWeight: 800, background: 'var(--brand)', color: '#000', padding: '2px 6px', borderRadius: 4, marginLeft: 'auto' }}>RECOMMENDED</span>}
            </div>
            {recos.bowlFirstPros.map((p, i) => (
              <div key={`p${i}`} style={{ display: 'flex', gap: 6, fontSize: 11, color: 'var(--text2)', marginBottom: 6, lineHeight: 1.5 }}>
                <span style={{ color: 'var(--brand)', flexShrink: 0 }}>✦</span><span>{p}</span>
              </div>
            ))}
            {recos.bowlFirstCons.map((c, i) => (
              <div key={`c${i}`} style={{ display: 'flex', gap: 6, fontSize: 11, color: 'var(--text2)', marginBottom: 6, lineHeight: 1.5 }}>
                <span style={{ color: 'var(--red)', flexShrink: 0 }}>⚠</span><span>{c}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-primary" style={{ flex: 1, height: 52, fontSize: 14 }} onClick={() => onChoose(true)}>
            🏏 BAT FIRST
          </button>
          <button className="btn btn-secondary" style={{ flex: 1, height: 52, fontSize: 14 }} onClick={() => onChoose(false)}>
            🎳 BOWL FIRST
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── PITCH CONDITIONS CARD ────────────────────────────────────────────────────
const CONDITIONS_INFO = {
  'Clear': {
    icon: '☀️', color: '#fbbf24',
    phases: [
      { label: 'Powerplay',    desc: 'Good carry, true bounce. Pace gets assistance early.' },
      { label: 'Middle Overs', desc: 'Flat pitch — batters dominate. Spin can grip.' },
      { label: 'Death Overs',  desc: 'Dew unlikely. Pace and yorkers effective.' },
    ],
  },
  'Overcast': {
    icon: '☁️', color: '#94a3b8',
    phases: [
      { label: 'Powerplay',    desc: 'Heavy swing movement. New ball lethal in PP.' },
      { label: 'Middle Overs', desc: 'Ball softens — swing reduces. Cutters effective.' },
      { label: 'Death Overs',  desc: 'Cloud cover persists. Swing bowlers stay dangerous.' },
    ],
  },
  'Heavy Dew': {
    icon: '💧', color: '#4fc3f7',
    phases: [
      { label: 'PP (Inn 1)',    desc: 'Dry ball — normal conditions. Bowl first has an edge.' },
      { label: 'Middle Overs', desc: 'Dew setting in — grip reducing for spinners.' },
      { label: 'Death (Inn 2)',desc: 'Wet ball — spinners ineffective. Pace only.' },
    ],
  },
};

function PitchConditionsCard({ conditions, toss, userWonToss, userBatsFirst }) {
  const info = CONDITIONS_INFO[conditions] || CONDITIONS_INFO['Clear'];
  return (
    <div className="card" style={{ margin: 0, background: `color-mix(in srgb, ${info.color} 6%, var(--surface))`, borderColor: `${info.color}40` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <span style={{ fontSize: 20 }}>{info.icon}</span>
        <div>
          <div style={{ fontWeight: 800, fontSize: 13, color: info.color }}>{conditions || 'Clear'} Conditions</div>
          {toss && (
            <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 1 }}>
              {userWonToss ? '🎯 Toss won' : '❌ Toss lost'} · {userBatsFirst ? 'Batting first' : 'Bowling first'}
            </div>
          )}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        {info.phases.map((p, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
            <div style={{ fontSize: 9, fontWeight: 800, color: info.color, background: `${info.color}18`, borderRadius: 3, padding: '2px 5px', flexShrink: 0, marginTop: 1 }}>{p.label}</div>
            <div style={{ fontSize: 11, color: 'var(--text2)', lineHeight: 1.5 }}>{p.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── MATCH-DAY XI PANEL (#2) ─────────────────────────────────────────────────
// Left side of the tactics screen: Playing XI in BATTING ORDER + an Impact Player
// slot + the Bench. Tap-to-swap / tap-to-reorder (no drag-and-drop). Enforces the
// basics: exactly 11, max 4 overseas (impact sub counts), ≥1 wicket-keeper, and a
// nominated captain. selectedIds is the batting order (index 0 = opener).
const MAX_XI_OS = 4;
function MatchXIPanel({ squad, xiIds, onChange, impactId, onImpact, captainId, onSetCaptain, brand = 'var(--brand)' }) {
  const [sel, setSel]   = useState(null); // { area:'xi'|'bench', idx?, id }
  const [warn, setWarn] = useState('');
  const byId = {}; (squad || []).forEach(p => { byId[p.id] = p; });
  const ids    = (xiIds || []).filter(id => byId[id]);       // drop released/missing
  const bench  = (squad || []).filter(p => !ids.includes(p.id));
  const osInXI = ids.filter(id => byId[id]?.overseas).length;
  const wkInXI = ids.filter(id => byId[id]?.role === 'WK').length;
  const impact = impactId ? byId[impactId] : null;

  const flash = (m) => { setWarn(m); setTimeout(() => setWarn(''), 2400); };
  const clear = () => setSel(null);

  const swap = (i, j) => { const a = [...ids]; [a[i], a[j]] = [a[j], a[i]]; onChange(a); clear(); };
  const putBenchAt = (benchId, idx) => {
    const outId = ids[idx];
    const delta = (byId[benchId]?.overseas ? 1 : 0) - (outId && byId[outId]?.overseas ? 1 : 0);
    if (osInXI + delta > MAX_XI_OS) { flash(`Max ${MAX_XI_OS} overseas in the XI`); clear(); return; }
    const a = [...ids]; a[idx] = benchId; if (impactId === benchId) onImpact(null); onChange(a); clear();
  };
  const addBench = (benchId) => {
    if (ids.length >= 11) { flash('XI is full — tap a player to swap'); clear(); return; }
    if ((byId[benchId]?.overseas ? 1 : 0) + osInXI > MAX_XI_OS) { flash(`Max ${MAX_XI_OS} overseas in the XI`); clear(); return; }
    if (impactId === benchId) onImpact(null);
    onChange([...ids, benchId]); clear();
  };
  const moveToEnd = (from) => { const a = [...ids]; const [m] = a.splice(from, 1); a.push(m); onChange(a); clear(); };
  const benchOut  = (idx) => { const a = [...ids]; a.splice(idx, 1); onChange(a); clear(); };

  const tapXI = (idx) => {
    const id = ids[idx];
    if (!sel) { if (id) setSel({ area: 'xi', idx, id }); return; }
    if (sel.area === 'xi') { if (sel.idx === idx) { clear(); return; } if (id) swap(sel.idx, idx); else moveToEnd(sel.idx); }
    else { if (id) putBenchAt(sel.id, idx); else addBench(sel.id); }
  };
  const tapBench = (id) => {
    if (!sel) { setSel({ area: 'bench', id }); return; }
    if (sel.area === 'xi') putBenchAt(id, sel.idx);
    else if (sel.id === id) clear();
    else setSel({ area: 'bench', id });
  };
  const toggleImpact = (id, e) => {
    e.stopPropagation();
    if (impactId === id) { onImpact(null); return; }
    if (byId[id]?.overseas && osInXI >= MAX_XI_OS) { flash(`${MAX_XI_OS} overseas already in XI — impact sub must be Indian`); return; }
    onImpact(id);
  };
  const nominateCap = (id, e) => { e.stopPropagation(); if (!captainId) onSetCaptain?.(id); };

  const isSel = (area, key) => sel && sel.area === area && (area === 'xi' ? sel.idx === key : sel.id === key);
  const slots = Array.from({ length: 11 }, (_, i) => ids[i] || null);
  const row   = { display: 'flex', alignItems: 'center', gap: 8, padding: '7px 9px', borderRadius: 8, cursor: 'pointer', fontSize: 12.5, transition: 'all .12s' };
  const pill  = (good) => ({ fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 20, background: good ? 'var(--green-dim)' : 'var(--red-dim)', color: good ? 'var(--green)' : 'var(--red)' });
  const reqs = [
    { label: `${ids.length}/11`, good: ids.length === 11 },
    { label: `${osInXI}/${MAX_XI_OS} overseas`, good: osInXI <= MAX_XI_OS },
    { label: wkInXI ? 'Keeper ✓' : 'No keeper', good: wkInXI >= 1 },
    { label: captainId ? 'Captain ✓' : 'No captain', good: !!captainId },
  ];

  return (
    <div className="card" style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '12px 16px', background: 'var(--surface2)', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="display" style={{ fontSize: 20 }}>Playing XI</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, justifyContent: 'flex-end' }}>
            {reqs.map(r => <span key={r.label} style={pill(r.good)}>{r.label}</span>)}
          </div>
        </div>
        {warn && <div style={{ fontSize: 11, color: 'var(--red)', fontWeight: 700, marginTop: 6 }}>⚠ {warn}</div>}
        <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 6, lineHeight: 1.5 }}>
          Tap a player then another to swap · tap an empty slot to fill from bench · © nominate captain · ◇ set impact sub · ✕ bench
        </div>
      </div>

      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Playing XI — batting order */}
        <div>
          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 7 }}>Batting order</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {slots.map((id, idx) => {
              const p = id ? byId[id] : null;
              const selected = isSel('xi', idx);
              const isCap = captainId && captainId === id;
              return (
                <div key={idx} onClick={() => tapXI(idx)} style={{ ...row, background: selected ? `${brand}33` : p ? 'var(--surface2)' : 'transparent', border: selected ? `1px solid ${brand}` : p ? '1px solid var(--border)' : '1px dashed var(--border2)', opacity: p ? 1 : 0.65 }}>
                  <span style={{ width: 16, fontWeight: 900, color: brand, flexShrink: 0, textAlign: 'center' }}>{idx + 1}</span>
                  {p ? (
                    <>
                      <span style={{ flex: 1, minWidth: 0, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.overseas && '✈️ '}{p.name}</span>
                      {p.role === 'WK' && <span style={{ fontSize: 9, background: 'rgba(255,215,0,0.16)', color: 'var(--gold)', padding: '1px 4px', borderRadius: 3, fontWeight: 800 }}>WK</span>}
                      <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 800, flexShrink: 0 }}>{p.role}</span>
                      {isCap
                        ? <span title="Season captain" style={{ fontSize: 10, background: 'var(--gold)', color: '#000', width: 17, height: 17, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, flexShrink: 0 }}>©</span>
                        : <span onClick={(e) => nominateCap(id, e)} title={captainId ? 'Captain locked for season' : 'Nominate captain'} style={{ fontSize: 12, color: captainId ? 'var(--border2)' : 'var(--text3)', width: 17, textAlign: 'center', cursor: captainId ? 'default' : 'pointer', flexShrink: 0 }}>©</span>}
                      <span onClick={(e) => { e.stopPropagation(); benchOut(idx); }} title="Send to bench" style={{ fontSize: 12, color: 'var(--text3)', width: 16, textAlign: 'center', fontWeight: 900, flexShrink: 0 }}>✕</span>
                    </>
                  ) : (
                    <span style={{ flex: 1, fontStyle: 'italic', color: 'var(--text3)' }}>Empty — tap to fill from bench</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Impact Player */}
        <div>
          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 7 }}>Impact Player</div>
          {impact ? (
            <div style={{ ...row, background: `${brand}18`, border: `1px solid ${brand}` }}>
              <span style={{ fontSize: 12, flexShrink: 0 }}>◆</span>
              <span style={{ flex: 1, minWidth: 0, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{impact.overseas && '✈️ '}{impact.name}</span>
              <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 800 }}>{impact.role}</span>
              <span onClick={(e) => toggleImpact(impact.id, e)} title="Clear impact sub" style={{ fontSize: 12, color: 'var(--text3)', width: 16, textAlign: 'center', fontWeight: 900 }}>✕</span>
            </div>
          ) : (
            <div style={{ fontSize: 11, color: 'var(--text3)', fontStyle: 'italic', padding: '6px 2px' }}>Tap ◇ on a bench player to name your impact sub.</div>
          )}
        </div>

        {/* Bench */}
        <div>
          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 7 }}>Bench ({bench.length})</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {bench.map(p => {
              const selected = isSel('bench', p.id);
              const isImpact = impactId === p.id;
              return (
                <div key={p.id} onClick={() => tapBench(p.id)} style={{ ...row, background: selected ? `${brand}33` : isImpact ? `${brand}12` : 'var(--surface2)', border: selected ? `1px solid ${brand}` : isImpact ? `1px solid ${brand}66` : '1px solid var(--border)' }}>
                  <span style={{ flex: 1, minWidth: 0, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.overseas && '✈️ '}{p.name}</span>
                  {p.role === 'WK' && <span style={{ fontSize: 9, background: 'rgba(255,215,0,0.16)', color: 'var(--gold)', padding: '1px 4px', borderRadius: 3, fontWeight: 800 }}>WK</span>}
                  <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 800 }}>{p.role}</span>
                  <span onClick={(e) => toggleImpact(p.id, e)} title={isImpact ? 'Impact sub' : 'Set as impact sub'} style={{ fontSize: 12, color: isImpact ? brand : 'var(--text3)', width: 16, textAlign: 'center', fontWeight: 900 }}>{isImpact ? '◆' : '◇'}</span>
                </div>
              );
            })}
            {bench.length === 0 && <div style={{ fontSize: 11, color: 'var(--text3)', fontStyle: 'italic' }}>No bench players.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

export const MatchdayTacticsUI = ({ squad, tactics, opponent, oppSquad, venue, conditions, onTacticsChange, onConfirm, seasonCaptain, onSetCaptain }) => {
  const [selectedIds, setSelectedIds] = useState(() => tactics?.batXI?.length ? [...tactics.batXI] : []);
  // Captain is a SEASON-level, set-once value (interim rule): once marked it is
  // preserved for the whole season — no per-match replace. Source of truth is
  // seasonCaptain (App.jsx); it can only be set here when not yet chosen.
  const captain = seasonCaptain || null;
  const [targetBowler, setTargetBowler] = useState(tactics?.targetBowler || null);
  const [impactPlayerId, setImpactPlayerId] = useState(tactics?.impactPlayerId || null);
  const [toss, setToss]               = useState(tactics?.toss || 'bat');
  const [matchupTargets, setMatchupTargets] = useState(tactics?.matchupTargets || []); // array of { batterId, bowlingType }
  const [showOppSidebar, setShowOppSidebar] = useState(true);
  const [tossResult, setTossResult] = useState(null); // { userWon, userBatsFirst } once rolled

  // Opposition sidebar: full squad sorted by rating
  const oppColor   = opponent && TEAM_META[opponent] ? TEAM_META[opponent].color : 'var(--text2)';
  const sortedOpp  = useMemo(() => [...(oppSquad || [])].sort((a, b) => (b.rating || 60) - (a.rating || 60)), [oppSquad]);
  const oppRoleColors = { BAT: '#4CAF50', WK: '#9C27B0', AR: '#FF9800', BOWL: '#F44336' };

  const selectedPlayers = selectedIds.map(id => (squad || []).find(p => p.id === id)).filter(Boolean);
  const bowlersInXI     = selectedPlayers.filter(p => p.role === 'BOWL' || p.role === 'AR');
  const wkInXI          = selectedPlayers.some(p => p.role === 'WK');
  const canConfirm      = selectedIds.length === 11 && wkInXI;

  const buildFinalTactics = (userBatsFirst, tossWon) => {
    const sortedBowl = [...selectedIds].sort((a, b) => {
      const ra = (squad || []).find(p => p.id === a)?.role;
      const rb = (squad || []).find(p => p.id === b)?.role;
      const w = r => r === 'BOWL' ? 0 : r === 'AR' ? 1 : 2;
      return w(ra) - w(rb);
    });
    return { batXI: selectedIds, bowlXI: sortedBowl, toss, captain, targetBowler, impactPlayerId, matchupTargets, userBatsFirst, tossWon };
  };

  // Confirm: roll the toss now, show result + (if won) bat/bowl decision overlay
  const handleConfirm = () => {
    const won = Math.random() > 0.5;
    const userBatsFirst = won ? (toss === 'bat') : (toss !== 'bat');
    setTossResult({ userWon: won, userBatsFirst });
  };

  // Called once the toss overlay is dismissed (either auto for loss, or user's choice for win)
  const handleTossChoice = (chosenBatFirst) => {
    const final = buildFinalTactics(chosenBatFirst, tossResult.userWon);
    onTacticsChange?.(final);
    onConfirm?.(final);
  };

  const selectStyle = { width: '100%', padding: '8px 12px', borderRadius: 8, background: 'var(--surface2)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: 13, fontWeight: 700, outline: 'none' };

  return (
    <>
      {tossResult && (
        <TossDecisionOverlay
          tossResult={tossResult}
          conditions={conditions}
          mySquad={selectedPlayers.length ? selectedPlayers : (squad || [])}
          oppSquad={sortedOpp}
          venue={venue}
          opponent={opponent}
          onChoose={handleTossChoice}
        />
      )}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20, alignItems: 'start' }}>
      {/* LEFT — Playing XI, Impact Player & Bench (#2) */}
      <MatchXIPanel
        squad={squad}
        xiIds={selectedIds}
        onChange={setSelectedIds}
        impactId={impactPlayerId}
        onImpact={setImpactPlayerId}
        captainId={captain}
        onSetCaptain={onSetCaptain}
      />

      {/* MIDDLE — tactical options */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Toss */}
        <div className="card" style={{ margin: 0 }}>
          <div className="label" style={{ marginBottom: 10 }}>Toss Decision</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {[{ id: 'bat', label: '🏏 Bat First' }, { id: 'bowl', label: '🎳 Bowl First' }].map(o => (
              <button key={o.id} onClick={() => setToss(o.id)} style={{ flex: 1, padding: '9px 0', borderRadius: 8, border: `2px solid ${toss === o.id ? 'var(--brand)' : 'var(--border)'}`, background: toss === o.id ? 'var(--brand-dim)' : 'transparent', color: toss === o.id ? 'var(--brand)' : 'var(--text2)', fontWeight: 800, fontSize: 12, cursor: 'pointer', textTransform: 'uppercase' }}>{o.label}</button>
            ))}
          </div>
        </div>

        {/* Captain — set ONCE for the season, then locked (no replace) */}
        <div className="card" style={{ margin: 0 }}>
          <div className="label" style={{ marginBottom: 8 }}>Season Captain</div>
          {captain ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
              <span style={{ fontSize: 14, color: 'var(--gold)' }}>©</span>
              <span>{(squad || []).find(p => p.id === captain)?.name || '—'}</span>
              <span style={{ fontSize: 10, color: 'var(--text3)', marginLeft: 'auto' }}>locked for the season</span>
            </div>
          ) : (
            <select value="" onChange={e => e.target.value && onSetCaptain?.(e.target.value)} disabled={!selectedIds.length} style={selectStyle}>
              <option value="">— Nominate (permanent) —</option>
              {selectedPlayers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
        </div>

        {/* Target Bowler */}
        <div className="card" style={{ margin: 0 }}>
          <div className="label" style={{ marginBottom: 8 }}>Designated Target Bowler</div>
          <select value={targetBowler || ''} onChange={e => setTargetBowler(e.target.value || null)} disabled={!bowlersInXI.length} style={selectStyle}>
            <option value="">— None —</option>
            {bowlersInXI.map(p => <option key={p.id} value={p.id}>{p.name} (R{p.rating})</option>)}
          </select>
        </div>

        {/* Matchups — our attack vs their batting (assignable) + their attack vs ours (scouting) */}
        <div className="card" style={{ margin: 0 }}>
          <div className="label" style={{ marginBottom: 4 }}>Matchups</div>
          <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 10, lineHeight: 1.5 }}>
            Assign a bowler to a weak opposition batter (e.g. Bumrah yorkers at Pant) — we bring
            them on when that batter is in. It's a form &amp; morale-based edge, not a guarantee.
          </div>
          <MatchupPlanner
            myXI={selectedPlayers}
            oppSquad={sortedOpp}
            matchupTargets={matchupTargets}
            onUpdate={setMatchupTargets}
          />
        </div>

        <button className="btn btn-primary btn-full" style={{ height: 54, fontSize: 15 }} disabled={!canConfirm} onClick={handleConfirm}>
          {canConfirm ? 'CONFIRM XI & GO TO TOSS'
            : selectedIds.length < 11 ? `Select ${11 - selectedIds.length} More Player${11 - selectedIds.length !== 1 ? 's' : ''}`
            : !wkInXI ? 'Add a Wicket-Keeper to the XI'
            : 'CONFIRM XI & GO TO TOSS'}
        </button>
        {opponent && <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text3)' }}>vs <strong style={{ color: oppColor }}>{opponent}</strong>{venue ? ` · ${venue.name}` : ''}</div>}
      </div>

      {/* RIGHT — opposition squad sidebar */}
      {showOppSidebar && (
        <div className="card" style={{ margin: 0, padding: 0, overflow: 'hidden', maxHeight: 660, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '12px 16px', background: `color-mix(in srgb, ${oppColor} 12%, var(--surface2))`, borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
            <div>
              <div className="display" style={{ fontSize: 16, color: oppColor }}>{opponent} SQUAD</div>
              <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 1 }}>Know your enemy</div>
            </div>
            <button onClick={() => setShowOppSidebar(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: 14 }}>✕</button>
          </div>
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {sortedOpp.map(p => {
              // Find key threats + counters from this player's traits
              const threats = Object.entries(TRAIT_COUNTERS).filter(([trait]) =>
                getTraitLevelLocal(p, trait) > 0
              );
              const rc = oppRoleColors[p.role] || '#fff';
              return (
                <div key={p.id} style={{ padding: '10px 14px', borderBottom: '1px solid var(--border2)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: threats.length ? 6 : 0 }}>
                    <div style={{ fontSize: 9, fontWeight: 800, color: rc, background: rc + '22', border: `1px solid ${rc}44`, borderRadius: 3, padding: '1px 5px', flexShrink: 0 }}>{p.role}</div>
                    <div style={{ fontWeight: 700, fontSize: 13, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                    <div className="mono" style={{ fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}>R{p.rating}</div>
                    {p.overseas && <span style={{ fontSize: 9 }}>✈️</span>}
                  </div>
                  {threats.map(([trait, info]) => (
                    <div key={trait} style={{ fontSize: 10, color: info.counter ? 'var(--amber)' : 'var(--red)', background: info.counter ? 'rgba(245,158,11,0.08)' : 'rgba(248,113,113,0.08)', borderRadius: 4, padding: '2px 6px', marginTop: 3, display: 'inline-block', marginRight: 4 }}>
                      {info.counter ? `✦ ${info.tip}` : `⚠ ${info.tip}`}
                    </div>
                  ))}
                </div>
              );
            })}
            {!sortedOpp.length && (
              <div style={{ padding: '20px 14px', textAlign: 'center', color: 'var(--text3)', fontSize: 12 }}>Opposition squad not available</div>
            )}
          </div>
        </div>
      )}
    </div>
    </>
  );
};

// ─── BALL-BY-BALL VISUALIZER ──────────────────────────────────────────────────
export const BallByBallVisualizer = ({
  innings, inningsNum, target, myTeam, opponent,
  battingTeamColor, bowlingTeamColor,
  onContinue, onTimeout, timeoutUsed,
}) => {
  const pStats = innings?.playerStats || innings?.pStats || [];
  const bStats = innings?.bowlerStats || innings?.bStats || [];

  // ── Over-by-over progressive reveal ──────────────────────────────────────
  // Build per-over summary lines from final stats (simulation already complete)
  const overSummaries = useMemo(() => {
    const lines = [];
    const batters = [...pStats].sort((a, b) => b.runs - a.runs);
    const bowlers = [...bStats].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy);
    const totalOvers = innings?.overs || 20;

    // Opening line
    if (batters[0] && batters[1]) {
      lines.push({ over: 0, text: `▶ Innings ${inningsNum} begins. ${batters[0].name} and ${batters[1].name} open the batting.${inningsNum === 2 && target ? ` Target: ${target}.` : ''}` });
    }

    // Powerplay summary (over 6)
    const ppRuns = Math.min(batters.slice(0, 2).reduce((s, p) => s + (p.runs || 0), 0), 70);
    lines.push({ over: 6, text: `📊 End of Powerplay — opening pair contributed ~${ppRuns} runs combined.` });

    // Mid-innings milestones: spread across overs 7-14
    batters.forEach((p, idx) => {
      if (p.runs >= 75) lines.push({ over: 8 + idx, text: `🌟 BRILLIANT KNOCK! ${p.name} — ${p.runs} runs off ${p.balls} balls. SR ${p.sr}.` });
      else if (p.runs >= 50) lines.push({ over: 9 + idx, text: `✊ FIFTY! ${p.name} brings up a half-century.` });
      if (p.sixes >= 3) lines.push({ over: 10 + idx, text: `💥 ${p.name} is clearing the ropes — ${p.sixes} sixes!` });
      if (p.dismissed && p.runs < 8) lines.push({ over: 3 + idx, text: `❌ Early blow — ${p.name} departs for ${p.runs}.` });
    });
    bowlers.forEach((b, idx) => {
      if (b.wickets >= 3) lines.push({ over: 11 + idx, text: `🎯 ${b.name} on fire — ${b.wickets}/${b.runs} (${b.overs} ov, Econ ${b.economy}).` });
      else if (b.wickets === 2) lines.push({ over: 12 + idx, text: `💫 Two wickets for ${b.name} (Econ ${b.economy}).` });
    });

    // Death overs (over 16)
    lines.push({ over: 16, text: `⚡ Death overs — ${innings?.runs || 0} on the board so far. Final push incoming.` });

    // Final line
    const total = innings?.runs || 0, wkts = innings?.wickets || 0, overs = innings?.overs || 20;
    if (target && total >= target) lines.push({ over: 20, text: `🏆 TARGET CHASED DOWN! ${total}/${wkts} in ${overs} overs.` });
    else if (inningsNum === 2) lines.push({ over: 20, text: `🏁 Innings closed. ${total}/${wkts} (${overs} ov). ${target ? `Fell ${target - total} short.` : ''}` });
    else lines.push({ over: 20, text: `🏁 Innings complete — ${total}/${wkts} (${overs} ov). Set target: ${total + 1}.` });

    // Sort by over, cap within 0-20
    return lines.sort((a, b) => a.over - b.over).map(l => ({ ...l, over: Math.min(20, Math.max(0, l.over)) }));
  }, [innings, inningsNum, target]);

  // Current revealed over (0 = start, 20 = done)
  const [revealedOver, setRevealedOver] = useState(0);
  const [paused,       setPaused]       = useState(false);
  const timerRef = useRef(null);
  const AUTO_ADVANCE_MS = 2200; // ms per over tick

  // Milestones where we auto-pause: over 10 (timeout), over 20 (done)
  const PAUSE_OVERS = new Set([10, 20]);

  const advance = useCallback(() => {
    setRevealedOver(prev => {
      const next = prev + 1;
      if (PAUSE_OVERS.has(next)) { setPaused(true); }
      return next;
    });
  }, []);

  useEffect(() => {
    if (paused || revealedOver >= 20) {
      clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(advance, AUTO_ADVANCE_MS);
    return () => clearInterval(timerRef.current);
  }, [paused, revealedOver, advance]);

  // Jump actions
  const jumpTo = (over) => { clearInterval(timerRef.current); setRevealedOver(over); setPaused(over < 20); };
  const resume = () => { setPaused(false); };

  // Visible commentary lines
  const visibleLines = overSummaries.filter(l => l.over <= revealedOver);
  const tickerRef = useRef(null);
  useEffect(() => { if (tickerRef.current) tickerRef.current.scrollTop = tickerRef.current.scrollHeight; }, [visibleLines.length]);

  const topBatter = [...pStats].sort((a, b) => b.runs - a.runs)[0];
  const topBowler = [...bStats].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0];
  const crr = innings?.ballsBowled > 0 ? ((innings.runs / innings.ballsBowled) * 6).toFixed(2) : '—';
  const rrr = (target && innings?.ballsBowled) ? (((target - innings.runs) / Math.max(1, 120 - innings.ballsBowled)) * 6).toFixed(2) : null;

  // Batting team colour for card headers
  const batColor = battingTeamColor || 'var(--brand)';
  const bowlColor = bowlingTeamColor || 'var(--text2)';

  const ColHeader = ({ cols }) => (
    <tr style={{ background: 'var(--surface2)' }}>
      {cols.map(c => <th key={c.k} style={{ padding: '7px 10px', textAlign: c.r ? 'right' : 'left', color: 'var(--text3)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>{c.k}</th>)}
    </tr>
  );

  const isComplete = revealedOver >= 20;
  const showTimeoutPrompt = revealedOver >= 10 && revealedOver < 20 && !timeoutUsed && inningsNum === 1 && onTimeout;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20, alignItems: 'start' }}>
      {/* LEFT — scoreboard + cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Live scoreboard */}
        <div className="card" style={{ margin: 0, padding: '20px 24px', background: `linear-gradient(135deg, color-mix(in srgb, ${batColor} 8%, transparent) 0%, transparent 70%)` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <div className="label" style={{ marginBottom: 4, color: batColor }}>Innings {inningsNum} {target ? `· Chasing ${target}` : '· Batting First'}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
                <div className="mono display" style={{ fontSize: 60, fontWeight: 900, lineHeight: 1 }}>{innings?.runs || 0}<span style={{ fontSize: 32, color: 'var(--text3)' }}>/{innings?.wickets || 0}</span></div>
                <div>
                  <div className="mono" style={{ fontSize: 20, fontWeight: 700, color: batColor }}>{innings?.overs || 0} ov</div>
                  <div style={{ fontSize: 11, color: 'var(--text3)' }}>CRR {crr}</div>
                </div>
              </div>
            </div>
            {target && (
              <div style={{ textAlign: 'right' }}>
                <div className="label" style={{ marginBottom: 4 }}>Need</div>
                <div className="mono display" style={{ fontSize: 40, fontWeight: 900, color: (innings?.runs || 0) >= target ? 'var(--brand)' : 'var(--gold)' }}>{Math.max(0, target - (innings?.runs || 0))}</div>
                {rrr && <div style={{ fontSize: 11, color: 'var(--text3)' }}>RRR {rrr}</div>}
              </div>
            )}
          </div>

          {/* Progress bar */}
          <div style={{ marginTop: 14, height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${(revealedOver / 20) * 100}%`, background: batColor, borderRadius: 2, transition: 'width 1s ease' }} />
          </div>
          <div style={{ marginTop: 4, fontSize: 10, color: 'var(--text3)' }}>Over {revealedOver} of 20</div>
        </div>

        {/* Batting card */}
        <div className="card" style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
          <div style={{ background: `color-mix(in srgb, ${batColor} 15%, var(--surface2))`, padding: '9px 14px', fontWeight: 800, fontSize: 11, textTransform: 'uppercase', letterSpacing: 2, color: batColor }}>Batting Card</div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead><ColHeader cols={[{k:'Batter'},{k:'R',r:1},{k:'B',r:1},{k:'4s',r:1},{k:'6s',r:1},{k:'SR',r:1}]} /></thead>
              <tbody>
                {pStats.filter(p => p.balls > 0 || p.dismissed).map(p => (
                  <tr key={p.id} style={{ borderBottom: '1px solid var(--border2)' }}>
                    <td style={{ padding: '9px 10px', fontWeight: 600 }}>
                      <div style={{ fontSize: 13 }}>{p.name}{!p.dismissed ? <span style={{ color: batColor }}> *</span> : ''}</div>
                      <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 1 }}>{p.dismissed ? 'dismissed' : 'not out'}</div>
                    </td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', fontWeight: 900, fontSize: 15, color: p.runs >= 50 ? 'var(--gold)' : '#fff' }}>{p.runs}</td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', color: 'var(--text2)' }}>{p.balls}</td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', color: '#4fc3f7' }}>{p.fours}</td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', color: 'var(--gold)' }}>{p.sixes}</td>
                    <td className="mono" style={{ padding: '9px 10px', textAlign: 'right', fontSize: 12, color: p.sr > 150 ? batColor : p.sr > 120 ? 'var(--gold)' : 'var(--text3)' }}>{p.sr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bowling figures */}
        <div className="card" style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
          <div style={{ background: `color-mix(in srgb, ${bowlColor} 15%, var(--surface2))`, padding: '9px 14px', fontWeight: 800, fontSize: 11, textTransform: 'uppercase', letterSpacing: 2, color: bowlColor }}>Bowling Figures</div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead><ColHeader cols={[{k:'Bowler'},{k:'O',r:1},{k:'R',r:1},{k:'W',r:1},{k:'Econ',r:1}]} /></thead>
              <tbody>
                {bStats.filter(b => b.overs > 0).map(b => (
                  <tr key={b.id} style={{ borderBottom: '1px solid var(--border2)' }}>
                    <td style={{ padding: '9px 10px', fontWeight: 600 }}>{b.name}</td>
                    <td className="mono" style={{ padding: '9px 10px', textAlign: 'right', color: 'var(--text2)' }}>{b.overs}</td>
                    <td className="mono" style={{ padding: '9px 10px', textAlign: 'right' }}>{b.runs}</td>
                    <td className="mono" style={{ padding: '9px 10px', textAlign: 'right', fontWeight: 900, color: b.wickets >= 3 ? 'var(--red)' : b.wickets >= 2 ? 'var(--gold)' : '#fff' }}>{b.wickets}</td>
                    <td className="mono" style={{ padding: '9px 10px', textAlign: 'right', fontSize: 12, color: b.economy <= 7 ? bowlColor : b.economy <= 9.5 ? 'var(--gold)' : 'var(--red)' }}>{b.economy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Action bar */}
        <div style={{ display: 'flex', gap: 10 }}>
          {!isComplete && paused && revealedOver < 20 && (
            <button className="btn btn-primary" style={{ height: 46, flex: 1 }} onClick={resume}>
              ▶ RESUME
            </button>
          )}
          {!isComplete && !paused && (
            <button className="btn btn-secondary" style={{ height: 46, flex: 1 }} onClick={() => setPaused(true)}>
              ⏸ PAUSE
            </button>
          )}
          {showTimeoutPrompt && paused && (
            <button className="btn btn-secondary" style={{ height: 46, flex: 1, color: 'var(--gold)', borderColor: 'var(--gold)' }} onClick={onTimeout}>
              ⏱ TAKE TIMEOUT
            </button>
          )}
          {!isComplete && (
            <button className="btn btn-secondary" style={{ height: 46, flex: 1 }} onClick={() => jumpTo(20)}>
              ⏭ JUMP TO RESULT
            </button>
          )}
          {isComplete && (
            <button className="btn btn-primary btn-full" style={{ height: 50, fontSize: 14 }} onClick={onContinue}>
              {inningsNum === 1 ? 'INNINGS BREAK →' : 'VIEW RESULT →'}
            </button>
          )}
        </div>
      </div>

      {/* RIGHT — top performers + commentary */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {topBatter && (
          <div className="card" style={{ margin: 0 }}>
            <div className="label" style={{ marginBottom: 8 }}>Top Performance</div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>{topBatter.name}</div>
            <div className="mono display" style={{ fontSize: 48, fontWeight: 900, color: topBatter.runs >= 50 ? 'var(--gold)' : batColor, lineHeight: 1 }}>
              {topBatter.runs}<span style={{ fontSize: 22, color: 'var(--text3)' }}>({topBatter.balls})</span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>{topBatter.fours}×4 · {topBatter.sixes}×6 · SR {topBatter.sr}</div>
            {topBowler && (
              <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border2)' }}>
                <div className="label" style={{ marginBottom: 6 }}>Best Bowler</div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{topBowler.name}</div>
                <div className="mono" style={{ fontSize: 18, color: 'var(--red)', fontWeight: 900 }}>{topBowler.wickets}<span style={{ color: 'var(--text3)' }}>/{topBowler.runs}</span></div>
                <div style={{ fontSize: 11, color: 'var(--text3)' }}>Econ {topBowler.economy} · {topBowler.overs} ov</div>
              </div>
            )}
          </div>
        )}

        {/* Progressive commentary ticker */}
        <div className="card" style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
          <div style={{ background: 'var(--surface2)', padding: '9px 14px', fontWeight: 800, fontSize: 11, textTransform: 'uppercase', letterSpacing: 2, color: 'var(--text2)' }}>
            Over-by-Over
            {!isComplete && <span style={{ float: 'right', color: 'var(--text3)', fontWeight: 400, fontSize: 10, textTransform: 'none' }}>Over {revealedOver}</span>}
          </div>
          <div ref={tickerRef} style={{ maxHeight: 360, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {visibleLines.map((line, i) => {
              const isLatest = i === visibleLines.length - 1;
              return (
                <div key={i} style={{ fontSize: 12, lineHeight: 1.6, color: isLatest ? '#fff' : 'var(--text2)', padding: '7px 10px', background: isLatest ? 'var(--brand-dim)' : 'transparent', borderRadius: 6, borderLeft: `3px solid ${isLatest ? batColor : 'transparent'}` }}>
                  {line.text}
                </div>
              );
            })}
            {visibleLines.length === 0 && (
              <div style={{ color: 'var(--text3)', fontSize: 12, padding: '8px 10px' }}>Innings underway…</div>
            )}
          </div>
        </div>

        {/* Jump buttons */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => jumpTo(10)} style={{ flex: 1, padding: '7px 0', borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text3)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>Skip to Over 10</button>
          <button onClick={() => jumpTo(20)} style={{ flex: 1, padding: '7px 0', borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text3)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>Skip to End</button>
        </div>
      </div>
    </div>
  );
};

// ─── BETWEEN INNINGS SCREEN ───────────────────────────────────────────────────
export const BetweenInningsScreen = ({ pausedState, myTeam, onTimeout, onResume, timeoutUsed }) => {
  const { completedInn1, inn1Target, tossDetails, conditions } = pausedState || {};
  const inn1   = completedInn1 || {};
  const pStats = inn1.playerStats || inn1.pStats || [];
  const bStats = inn1.bowlerStats || inn1.bStats || [];
  const topBat = [...pStats].sort((a, b) => b.runs - a.runs)[0];
  const topBwl = [...bStats].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0];
  const target = inn1Target || (inn1.runs + 1) || 0;

  const rrrMatrix = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18].map(ov => {
    const rem = 20 - ov;
    return { ov, rrr: rem > 0 ? (target / rem).toFixed(2) : '—' };
  });

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Banner */}
      <div className="card" style={{ margin: 0, textAlign: 'center', padding: '28px 24px', background: 'linear-gradient(135deg, rgba(251,191,36,0.08) 0%, transparent 60%)', borderColor: 'var(--gold)' }}>
        <div className="display" style={{ fontSize: 16, color: 'var(--gold)', letterSpacing: 3, marginBottom: 6 }}>INNINGS BREAK</div>
        <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 20 }}>{tossDetails}</div>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 36, flexWrap: 'wrap' }}>
          <div>
            <div className="label" style={{ marginBottom: 4 }}>Innings 1 Total</div>
            <div className="mono display" style={{ fontSize: 56, fontWeight: 900, lineHeight: 1 }}>{inn1.runs || 0}<span style={{ fontSize: 28, color: 'var(--text3)' }}>/{inn1.wickets || 0}</span></div>
            <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>{inn1.overs || 0} overs</div>
          </div>
          <div style={{ fontSize: 36, color: 'rgba(255,255,255,0.15)' }}>▶</div>
          <div>
            <div className="label" style={{ color: 'var(--gold)', marginBottom: 4 }}>Target</div>
            <div className="mono display" style={{ fontSize: 56, fontWeight: 900, color: 'var(--gold)', lineHeight: 1 }}>{target}</div>
            <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>RRR: {(target / 20).toFixed(2)}</div>
          </div>
        </div>
      </div>

      {/* Top performers */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        {topBat && (
          <div className="card" style={{ margin: 0 }}>
            <div className="label" style={{ marginBottom: 8 }}>Top Batter</div>
            <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>{topBat.name}</div>
            <div className="mono display" style={{ fontSize: 38, color: 'var(--brand)', lineHeight: 1 }}>{topBat.runs}<span style={{ fontSize: 18, color: 'var(--text3)' }}>({topBat.balls})</span></div>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>SR {topBat.sr} · {topBat.fours}×4 · {topBat.sixes}×6</div>
          </div>
        )}
        {topBwl && (
          <div className="card" style={{ margin: 0 }}>
            <div className="label" style={{ marginBottom: 8 }}>Top Bowler</div>
            <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>{topBwl.name}</div>
            <div className="mono display" style={{ fontSize: 38, color: 'var(--red)', lineHeight: 1 }}>{topBwl.wickets}<span style={{ color: 'var(--text3)', fontSize: 22 }}>/{topBwl.runs}</span></div>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>Econ {topBwl.economy} · {topBwl.overs} ov</div>
          </div>
        )}
      </div>

      {/* RRR matrix */}
      <div className="card" style={{ margin: 0 }}>
        <div className="label" style={{ marginBottom: 12 }}>Required Run Rate — by Over</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
          {rrrMatrix.map(({ ov, rrr }) => {
            const n = parseFloat(rrr);
            const heat = n > 14 ? 'var(--red)' : n > 11 ? 'var(--gold)' : n > 8 ? '#fff' : 'var(--brand)';
            return (
              <div key={ov} style={{ textAlign: 'center', padding: '8px 4px', borderRadius: 8, background: ov === 0 ? 'var(--brand-dim)' : 'var(--surface2)', border: `1px solid ${ov === 0 ? 'var(--brand)' : 'var(--border2)'}` }}>
                <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', marginBottom: 3 }}>Ov {ov}</div>
                <div className="mono" style={{ fontSize: 13, fontWeight: 900, color: heat }}>{rrr}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Conditions banner */}
      {conditions && conditions !== 'Clear' && (
        <div style={{ padding: '10px 16px', borderRadius: 10, border: `1px solid ${conditions === 'Heavy Dew' ? '#4fc3f7' : 'var(--border)'}`, background: conditions === 'Heavy Dew' ? 'rgba(79,195,247,0.07)' : 'rgba(255,255,255,0.04)', fontSize: 13, fontWeight: 600, color: conditions === 'Heavy Dew' ? '#4fc3f7' : 'var(--text2)' }}>
          {conditions === 'Heavy Dew' ? '💧 Heavy Dew — seam grip lost, dew factor active in 2nd innings' : '☁️ Overcast — swing conditions possible'}
        </div>
      )}

      {/* Actions */}
      <div style={{ display: 'flex', gap: 12 }}>
        {onTimeout && (
          <button
            className="btn btn-secondary"
            style={{ height: 52, flex: 1, opacity: timeoutUsed ? 0.4 : 1, color: timeoutUsed ? 'var(--text3)' : undefined }}
            onClick={onTimeout}
            disabled={!!timeoutUsed}
          >
            ⏱️ {timeoutUsed ? 'TIMEOUT USED' : 'TAKE TIMEOUT'}
          </button>
        )}
        <button className="btn btn-primary" style={{ height: 52, flex: 2, fontSize: 15 }} onClick={onResume}>
          START INNINGS 2 →
        </button>
      </div>
    </div>
  );
};

// ─── MATCH RESULT UI ──────────────────────────────────────────────────────────
export const MatchResultUI = ({ result, myTeam, opponent, onContinue }) => {
  if (!result) return null;
  const { won, resultText, manOfTheMatch, tossDetails, userScore, oppScore, inn1, inn2, userBatsFirst } = result;
  const myColor  = myTeam && TEAM_META[myTeam] ? TEAM_META[myTeam].color : 'var(--brand)';
  const oppLabel = opponent || 'Opponent';

  const ScorecardBlock = ({ title, batStats, bowlStats, accentColor }) => {
    const bats  = (batStats || []).filter(p => p.balls > 0);
    const bowls = (bowlStats || []).filter(b => b.overs > 0);
    return (
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: accentColor, textTransform: 'uppercase', letterSpacing: 2, paddingBottom: 8, borderBottom: `2px solid ${accentColor}30`, marginBottom: 12 }}>{title}</div>
        {/* Batting */}
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, marginBottom: 14 }}>
          <thead>
            <tr>{[['Batter','l'],['R','r'],['B','r'],['SR','r']].map(([h,a]) => <th key={h} style={{ padding:'6px 10px', textAlign: a==='r'?'right':'left', color:'var(--text3)', fontSize:10, fontWeight:700, textTransform:'uppercase' }}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {bats.map(p => (
              <tr key={p.id} style={{ borderBottom: '1px solid var(--border2)' }}>
                <td style={{ padding: '8px 10px', fontWeight: 600 }}>{p.name}{!p.dismissed ? <span style={{ color: 'var(--brand)' }}> *</span> : ''}</td>
                <td className="mono" style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 900, color: p.runs >= 50 ? 'var(--gold)' : '#fff' }}>{p.runs}</td>
                <td className="mono" style={{ padding: '8px 10px', textAlign: 'right', color: 'var(--text3)' }}>{p.balls}</td>
                <td className="mono" style={{ padding: '8px 10px', textAlign: 'right', fontSize: 11, color: p.sr > 150 ? 'var(--brand)' : 'var(--text2)' }}>{p.sr}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {/* Bowling */}
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr>{[['Bowler','l'],['O','r'],['R','r'],['W','r'],['Econ','r']].map(([h,a]) => <th key={h} style={{ padding:'5px 10px', textAlign: a==='r'?'right':'left', color:'var(--text3)', fontSize:10, fontWeight:700, textTransform:'uppercase' }}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {bowls.map(b => (
              <tr key={b.id} style={{ borderBottom: '1px solid var(--border2)' }}>
                <td style={{ padding: '7px 10px', fontWeight: 600 }}>{b.name}</td>
                <td className="mono" style={{ padding: '7px 10px', textAlign: 'right', color: 'var(--text2)' }}>{b.overs}</td>
                <td className="mono" style={{ padding: '7px 10px', textAlign: 'right' }}>{b.runs}</td>
                <td className="mono" style={{ padding: '7px 10px', textAlign: 'right', fontWeight: 900, color: b.wickets >= 3 ? 'var(--red)' : b.wickets >= 2 ? 'var(--gold)' : '#fff' }}>{b.wickets}</td>
                <td className="mono" style={{ padding: '7px 10px', textAlign: 'right', color: b.economy <= 7 ? 'var(--brand)' : b.economy > 10 ? 'var(--red)' : 'var(--text2)' }}>{b.economy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Result banner */}
      <div className="card" style={{ margin: 0, textAlign: 'center', padding: '32px 24px', background: won ? 'linear-gradient(135deg, rgba(74,222,128,0.1) 0%, transparent 60%)' : 'linear-gradient(135deg, rgba(248,113,113,0.1) 0%, transparent 60%)', borderColor: won ? 'var(--brand)' : 'var(--red)' }}>
        <div className="display" style={{ fontSize: 16, color: won ? 'var(--brand)' : 'var(--red)', letterSpacing: 4, marginBottom: 6 }}>{won ? '🏆  VICTORY' : '💔  DEFEAT'}</div>
        <div className="display" style={{ fontSize: 40, fontWeight: 900, lineHeight: 1.1 }}>{resultText}</div>
        {tossDetails && <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 8 }}>{tossDetails}</div>}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 48, marginTop: 20, flexWrap: 'wrap' }}>
          <div>
            <div className="label" style={{ color: myColor, marginBottom: 4 }}>{myTeam || 'Your XI'}</div>
            <div className="mono" style={{ fontSize: 26, fontWeight: 900 }}>{userScore}</div>
          </div>
          <div>
            <div className="label" style={{ marginBottom: 4 }}>{oppLabel}</div>
            <div className="mono" style={{ fontSize: 26, fontWeight: 900, color: 'var(--text2)' }}>{oppScore}</div>
          </div>
        </div>
      </div>

      {/* Player of the Match */}
      {manOfTheMatch && manOfTheMatch !== 'N/A' && (
        <div className="card" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 20, padding: '18px 24px', background: 'linear-gradient(135deg, rgba(251,191,36,0.07) 0%, transparent 70%)', borderColor: 'var(--gold)' }}>
          <div style={{ fontSize: 38 }}>🏅</div>
          <div>
            <div className="label" style={{ color: 'var(--gold)', marginBottom: 4 }}>Player of the Match</div>
            <div className="display" style={{ fontSize: 30, fontWeight: 900, color: 'var(--gold)' }}>{manOfTheMatch}</div>
          </div>
        </div>
      )}

      {/* Full scorecards */}
      <div className="card" style={{ margin: 0 }}>
        {inn1 && (
          <ScorecardBlock
            title={`${userBatsFirst ? (myTeam || 'Your XI') : oppLabel} Innings (Inn 1)`}
            batStats={inn1.playerStats || inn1.pStats}
            bowlStats={inn1.bowlerStats || inn1.bStats}
            accentColor={userBatsFirst ? myColor : 'var(--text2)'}
          />
        )}
        {inn2 && (
          <ScorecardBlock
            title={`${!userBatsFirst ? (myTeam || 'Your XI') : oppLabel} Innings (Inn 2)`}
            batStats={inn2.playerStats || inn2.pStats}
            bowlStats={inn2.bowlerStats || inn2.bStats}
            accentColor={!userBatsFirst ? myColor : 'var(--text2)'}
          />
        )}
      </div>

      {/* Match insights */}
      {result.insights && result.insights.length > 0 && (
        <div className="card" style={{ margin: 0 }}>
          <div className="label" style={{ marginBottom: 14 }}>Match Analysis</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {result.insights.map((ins, i) => (
              <div key={i} style={{ display: 'flex', gap: 12, padding: '10px 12px', borderRadius: 8, background: ins.type === 'warning' ? 'rgba(248,113,113,0.06)' : 'rgba(74,222,128,0.06)', border: `1px solid ${ins.type === 'warning' ? 'rgba(248,113,113,0.2)' : 'rgba(74,222,128,0.2)'}` }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>{ins.type === 'warning' ? '⚠️' : '✦'}</span>
                <div style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.6 }}>{ins.text}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <button className="btn btn-primary btn-full" style={{ height: 58, fontSize: 16 }} onClick={onContinue}>
        BACK TO LEAGUE STANDINGS →
      </button>
    </div>
  );
};

// ─── LIVE MATCH INSIGHTS ENGINE ──────────────────────────────────────────────
// Generates 1 major + 1 minor recommendation with 2 reasons + 1 risk each.
// Only uses information legitimately knowable at the pause point — never
// peeks at the final score of an innings still in progress.

function buildInsight(type, action, title, reasons, risk, payload) {
  return { type, action, title, reasons: reasons.slice(0, 2), risk, payload };
}

/**
 * Mid-innings-1 timeout (after over 10). Only squad composition, conditions,
 * and opposition threats are known — the rest of the innings hasn't happened yet.
 */
function generateMidInningsInsights({ conditions, mySquad, oppSquad, matchTactics, userBatsFirst }) {
  const insights = [];
  const playingIds = new Set([...(matchTactics?.batXI || []), ...(matchTactics?.bowlXI || [])]);
  const bench = (mySquad || []).filter(p => !playingIds.has(p.id));

  if (userBatsFirst) {
    // We're batting — recommendations about acceleration / matchup targeting
    const benchFinishers = bench.filter(p => getTraitLevelLocal(p, 'DEATH_FINISHER') >= 3);
    const oppThreats = (oppSquad || []).filter(p =>
      getTraitLevelLocal(p, 'YORKER_MACHINIST') >= 3 || getTraitLevelLocal(p, 'STRIKE_BOWLER') >= 3
    );
    if (benchFinishers.length) {
      insights.push(buildInsight('major', 'note', `Hold ${benchFinishers[0].name} back for the death overs`, [
        `${benchFinishers[0].name} is a death-overs finisher — most valuable with fewer overs left.`,
        `Sending him in too early wastes his biggest strength.`,
      ], `If your top order collapses early you may need him sooner than planned.`));
    }
    if (oppThreats.length) {
      insights.push(buildInsight('minor', 'note', `Watch out for ${oppThreats[0].name} at the death`, [
        `${oppThreats[0].name} is a recognised death-overs threat for the opposition.`,
        `Plan to rotate strike against him rather than force the boundary.`,
      ], `Going hard at him risks losing a wicket right when momentum matters most.`));
    }
    if (!insights.length) {
      insights.push(buildInsight('major', 'note', 'Keep building — no major changes needed', [
        'Your batting order matches the conditions reasonably well.',
        'No clear opposition mismatch has emerged yet.',
      ], 'Conditions can still shift — stay ready to adapt at the innings break.'));
    }
  } else {
    // We're bowling — recommendations about matchup targeting / containment
    const oppDangerBatters = (oppSquad || []).filter(p =>
      getTraitLevelLocal(p, 'SPIN_BASH') >= 3 || getTraitLevelLocal(p, 'PACE_BASH') >= 3
    );
    const myContainers = (mySquad || []).filter(p =>
      playingIds.has(p.id) && (getTraitLevelLocal(p, 'CONTAINER') >= 3 || getTraitLevelLocal(p, 'LINE_AND_LENGTH') >= 3)
    );
    if (oppDangerBatters.length && myContainers.length) {
      insights.push(buildInsight('major', 'matchup', `Bowl ${myContainers[0].name} at ${oppDangerBatters[0].name}`, [
        `${oppDangerBatters[0].name} is a known strength-hitter for the opposition.`,
        `${myContainers[0].name}'s control makes him hard to target cleanly.`,
      ], `If ${myContainers[0].name} loses his line under pressure this can backfire badly.`,
        { batterId: oppDangerBatters[0].id, batterName: oppDangerBatters[0].name, bowlingType: 'container' }));
    }
    if (conditions === 'Heavy Dew') {
      insights.push(buildInsight('minor', 'note', 'Front-load your spin overs now', [
        'Dew will start reducing grip from over 7 onward in this innings if it sets in.',
        'Your spinners are more effective bowled now than held back.',
      ], 'Using spin too early gives the opposition a long pace-friendly stretch at the death.'));
    }
    if (!insights.length) {
      insights.push(buildInsight('major', 'note', 'Stay the course — bowling plan looks sound', [
        'No clear opposition mismatch has presented itself yet.',
        'Current bowling order suits the conditions.',
      ], 'Be ready to adjust if a batter starts dominating a specific bowler.'));
    }
  }

  return insights;
}

/**
 * Between-innings timeout. Innings 1 has genuinely finished — its result,
 * the target, and conditions evolution are all legitimately knowable now.
 */
function generateChaseInsights({ pausedState, mySquad, oppSquad }) {
  const insights = [];
  const { completedInn1, inn1Target, conditions, userBatsFirst } = pausedState || {};
  const inn1 = completedInn1 || {};
  const bStats = inn1.bowlerStats || inn1.bStats || [];
  const pStats = inn1.playerStats || inn1.pStats || [];

  if (userBatsFirst) {
    // We bowled first, now we chase. Insights about who troubled them and who we face.
    const expensiveOppBowlers = bStats.filter(b => b.economy > 9.5 && b.overs >= 2);
    const oppSwingThreats = (oppSquad || []).filter(p => getTraitLevelLocal(p, 'SWING_PRODIGY') >= 3);
    const myTopOrderSwingWeak = (mySquad || []).filter(p => getTraitLevelLocal(p, 'PP_EXPLOSIVE') === 0).slice(0, 2);

    if (expensiveOppBowlers.length) {
      insights.push(buildInsight('major', 'note', `Target ${expensiveOppBowlers[0].name} early in the chase`, [
        `${expensiveOppBowlers[0].name} went for ${expensiveOppBowlers[0].economy} an over in their own innings.`,
        `Building the chase around his overs gives you the best run-rate boost.`,
      ], `If conditions shift between innings he may bowl tighter the second time around.`));
    }
    if (oppSwingThreats.length && conditions !== 'Heavy Dew') {
      insights.push(buildInsight('minor', 'note', `Survive ${oppSwingThreats[0].name}'s opening burst`, [
        `${oppSwingThreats[0].name} has shown swing-bowling form — dangerous with the new ball.`,
        `A watchful start through his overs sets up the rest of the chase.`,
      ], `Being too defensive against him can let the required rate climb out of reach.`));
    }
    if (!insights.length) {
      const target = inn1Target || (inn1.runs || 0) + 1;
      insights.push(buildInsight('major', 'note', `Chase looks straightforward at ${target}`, [
        `The target isn't demanding relative to typical totals at this ground.`,
        `No standout opposition bowling threat emerged in their innings.`,
      ], `Complacency in a "simple" chase has cost teams before — keep wickets in hand.`));
    }
  } else {
    // We batted first, now we defend. Insights about our own bowling matchups for the chase.
    const myStrikeBowlers = (mySquad || []).filter(p => getTraitLevelLocal(p, 'STRIKE_BOWLER') >= 3);
    const myExpensiveAtDeath = (mySquad || []).filter(p => getTraitLevelLocal(p, 'EXPENSIVE_DEATH') >= 1);
    const oppFinishers = (oppSquad || []).filter(p => getTraitLevelLocal(p, 'DEATH_FINISHER') >= 3);

    if (myStrikeBowlers.length) {
      insights.push(buildInsight('major', 'note', `Lead with ${myStrikeBowlers[0].name} in the chase`, [
        `${myStrikeBowlers[0].name} is your most likely wicket-taker against a fresh top order.`,
        `Early wickets put real pressure on a chasing side.`,
      ], `Overusing him early leaves fewer overs in hand if the match goes deep.`));
    }
    if (myExpensiveAtDeath.length && oppFinishers.length) {
      insights.push(buildInsight('minor', 'note', `Manage ${myExpensiveAtDeath[0].name}'s overs carefully at the death`, [
        `He has a history of leaking runs in the closing overs.`,
        `${oppFinishers[0].name} is exactly the batter who can punish that.`,
      ], `Avoiding him completely may overload your other bowlers' workload.`));
    }
    if (!insights.length) {
      insights.push(buildInsight('major', 'note', 'Defend with your standard bowling order', [
        'No specific opposition threat stands out from the data available.',
        'Your bowling attack matches up reasonably well across the board.',
      ], 'Stay ready to adjust once you see how their innings actually unfolds.'));
    }
  }

  return insights;
}


export const TimeoutModal = ({ isOpen, mode, conditions, mySquad, oppSquad, matchTactics, pausedState, onApply, onChoice }) => {
  if (!isOpen) return null;

  // mode: 'mid_innings' (during innings 1, BallByBallVisualizer) or 'between_innings' (chase planning)
  const insights = mode === 'between_innings'
    ? generateChaseInsights({ pausedState, mySquad, oppSquad })
    : generateMidInningsInsights({
        conditions, mySquad, oppSquad, matchTactics,
        userBatsFirst: pausedState ? pausedState.userBatsFirst : (matchTactics?.userBatsFirst ?? true),
      });

  const major = insights.find(i => i.type === 'major');
  const minor = insights.find(i => i.type === 'minor');

  const InsightCard = ({ insight }) => {
    if (!insight) return null;
    const isMajor = insight.type === 'major';
    return (
      <div style={{
        borderRadius: 10, border: `1px solid ${isMajor ? 'var(--gold)' : 'var(--border)'}`,
        background: isMajor ? 'rgba(251,191,36,0.06)' : 'var(--surface2)', padding: '14px 16px', marginBottom: 12,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <span style={{ fontSize: 14 }}>{isMajor ? '⚡' : '💡'}</span>
          <span style={{ fontSize: 10, fontWeight: 800, color: isMajor ? 'var(--gold)' : 'var(--text3)', textTransform: 'uppercase', letterSpacing: 1 }}>
            {isMajor ? 'Major Recommendation' : 'Minor Recommendation'}
          </span>
        </div>
        <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 8 }}>{insight.title}</div>
        {insight.reasons.map((r, i) => (
          <div key={i} style={{ display: 'flex', gap: 6, fontSize: 11, color: 'var(--text2)', marginBottom: 4, lineHeight: 1.5 }}>
            <span style={{ color: isMajor ? 'var(--gold)' : 'var(--brand)', flexShrink: 0 }}>✦</span><span>{r}</span>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 6, fontSize: 11, color: 'var(--red)', marginTop: 6, lineHeight: 1.5 }}>
          <span style={{ flexShrink: 0 }}>⚠</span><span style={{ color: 'var(--text2)' }}>{insight.risk}</span>
        </div>
        <button
          className={isMajor ? 'btn btn-primary' : 'btn btn-secondary'}
          style={{ height: 40, fontSize: 12, marginTop: 10, width: '100%' }}
          onClick={() => onApply?.(insight)}
        >
          APPLY {isMajor ? 'MAJOR' : 'MINOR'} RECOMMENDATION
        </button>
      </div>
    );
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.82)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 16, overflowY: 'auto' }}>
      <div className="card" style={{ width: 460, maxWidth: '94vw', padding: '28px 26px', margin: 'auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 18 }}>
          <div className="display" style={{ fontSize: 24, color: 'var(--gold)', marginBottom: 4 }}>TACTICAL TIMEOUT</div>
          <div style={{ color: 'var(--text3)', fontSize: 12 }}>
            {mode === 'between_innings' ? 'Plan your chase or your defence.' : 'Adjust your plan for the rest of this innings.'}
          </div>
        </div>

        <InsightCard insight={major} />
        <InsightCard insight={minor} />

        <div style={{ borderTop: '1px solid var(--border2)', marginTop: 16, paddingTop: 16 }}>
          <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 8 }}>Or use a general gameplan shift</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-secondary" style={{ flex: 1, height: 42, fontSize: 12 }} onClick={() => onChoice('attack')}>⚔️ ATTACK</button>
            <button className="btn btn-secondary" style={{ flex: 1, height: 42, fontSize: 12 }} onClick={() => onChoice('defend')}>🛡️ DEFEND</button>
          </div>
        </div>

        <button onClick={() => onChoice(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: 12, textDecoration: 'underline', display: 'block', margin: '14px auto 0' }}>
          Cancel — no change
        </button>
      </div>
    </div>
  );
};