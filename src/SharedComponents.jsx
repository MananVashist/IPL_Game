// src/SharedComponents.jsx
import React, { useState, useRef, useEffect } from 'react';
import { TEAM_META, getSquadWeaknesses } from './Data';
import { getAuctionBadges } from './EngineUtils';
import { getStrength, getWeakness, getFormPct, getFatiguePct, formLabel, fatigueLabel } from './tactics';

const cr = n => `₹${Number(n || 0).toFixed(2)}Cr`;

// ─── TRAIT DESCRIPTIONS ───────────────────────────────────────────────────────
const TRAIT_DESCRIPTIONS = {
  RUN_MACHINE:          "Consistent scorer. High survival, meticulous accumulation.",
  ANCHOR:               "Builds innings. Low wicket risk, slows scoring acceleration.",
  PP_EXPLOSIVE:         "Powerplay destroyer. Boundary surge in overs 1–6.",
  SPIN_BASH:            "Dominates spin bowlers. Timing and placement boost vs spin.",
  PACE_BASH:            "Dominates pace bowlers. Reads short-pitch deliveries well.",
  DEATH_FINISHER:       "Match-winner in overs 16–20. Exponential power-hitting.",
  SHORT_BALL_VULNERABLE:"Struggles vs short-pitched bowling. Wicket risk spike.",
  SHORT_BALL_DOMINANT:  "Thrives on short balls. Hooks and pulls with authority.",
  PINCH_HITTER:         "Max risk/reward. Spikes both boundaries and wicket chance.",
  STRIKE_ROTATOR:       "Minimises dot balls. Keeps scoreboard ticking vs any field.",
  CAMEO_SPECIALIST:     "Explosive on arrival. High boundary odds, higher early risk.",
  SWING_PRODIGY:        "New ball menace. Swing and movement in overs 1–6.",
  SHORT_BALL_SPECIALIST:"Preys on vulnerable batters. Short-pitch wicket machine.",
  YORKER_MACHINIST:     "Death over specialist. Pinpoint yorkers, dry up boundaries.",
  SLOW_CUTTER_SPECIALIST:"Thrives on slow pitches. Induces mistimed aerial shots.",
  MYSTERY_WEAPON:       "Unreadable. Suppresses batter control for 6 balls faced.",
  LINE_AND_LENGTH:      "Metronomic accuracy. Dries up runs over long spells.",
  STRIKE_BOWLER:        "Wicket magnet. Takes wickets across all phases.",
  CONTAINER:            "Middle-overs specialist. Locks down run-rate variance.",
  EXPENSIVE_DEATH:      "Leaks runs under pressure in overs 16–20.",
  PART_TIME_SNIPER:     "Unpredictable partnership breaker. Used sparingly.",
};

// ─── SHARED PRIMITIVES ────────────────────────────────────────────────────────
export function TLogo({ team, size = 32 }) {
  if (!TEAM_META[team]) return null;
  return (
    <img
      src={TEAM_META[team].logo}
      alt={team}
      style={{ width: size, height: size, objectFit: 'contain', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.5))' }}
      onError={e => { e.target.style.display = 'none'; }}
    />
  );
}

export function TraitBadges({ traits }) {
  const [tooltip, setTooltip] = useState(null);
  if (!traits?.length) return null;
  return (
    <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '6px', position: 'relative' }}>
      {traits.map(t => {
        const p = t.split('_');
        const lvl = p.pop();
        const traitKey = p.join('_');
        const shortName = p.join(' ')
          .replace('SPECIALIST', 'SPEC')
          .replace('VULNERABLE', 'VULN')
          .replace('PRODIGY', 'PROG')
          .replace('MACHINIST', 'MACH')
          .replace('ROTATOR', 'ROTR')
          .replace('EXPLOSIVE', 'EXPL')
          .replace('FINISHER', 'FNSH')
          .replace('DOMINANT', 'DOM')
          .replace('HITTER', 'HITR');
        const isBad   = t.includes('VULNERABLE') || t.includes('EXPENSIVE');
        const isElite = parseInt(lvl, 10) >= 4;
        const color   = isBad ? 'var(--red)' : isElite ? 'var(--gold)' : 'var(--text2)';
        const desc    = TRAIT_DESCRIPTIONS[traitKey] || '';
        return (
          <div key={t} style={{ position: 'relative' }}>
            <span
              onMouseEnter={() => setTooltip(t)}
              onMouseLeave={() => setTooltip(null)}
              style={{ fontSize: '9px', fontWeight: '800', padding: '3px 6px', borderRadius: '4px', background: `color-mix(in srgb, ${color} 15%, transparent)`, color, border: `1px solid ${color}40`, textTransform: 'uppercase', cursor: 'help', display: 'inline-block' }}
            >
              {shortName} <span style={{ opacity: 0.6 }}>L{lvl}</span>
            </span>
            {tooltip === t && desc && (
              <div style={{ position: 'absolute', bottom: '100%', left: 0, zIndex: 999, background: '#1a1f2e', border: `1px solid ${color}60`, borderRadius: 8, padding: '8px 10px', width: 200, fontSize: 11, color: '#e2e8f0', lineHeight: 1.5, marginBottom: 4, boxShadow: '0 8px 24px rgba(0,0,0,0.6)', pointerEvents: 'none' }}>
                <div style={{ fontWeight: 800, color, marginBottom: 3, fontSize: 10, textTransform: 'uppercase' }}>{shortName} · Level {lvl}</div>
                {desc}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── METRIC BADGES ─────────────────────────────────────────────────────────────
// B2: best-2 (green) + worst-2 (red) role-relevant metrics as "LABEL X/10".
// Shared by auction cards AND squad cards. Null-metrics players → "Limited data".
export function MetricBadges({ player }) {
  const badges = getAuctionBadges(player);
  if (!badges) {
    return (
      <div style={{ display: 'flex', marginTop: 6 }}>
        <span style={{ fontSize: 9, fontWeight: 700, padding: '3px 8px', borderRadius: 4, background: 'rgba(255,255,255,0.06)', color: 'var(--text3)', border: '1px solid var(--border)' }}>
          Limited data
        </span>
      </div>
    );
  }
  const pill = (b, good) => (
    <span key={(good ? 's' : 'w') + b.label} style={{
      fontSize: 9, fontWeight: 800, padding: '3px 7px', borderRadius: 4,
      background: good ? 'rgba(74,222,128,0.14)' : 'rgba(248,113,113,0.12)',
      color: good ? 'var(--green)' : 'var(--red)',
      border: `1px solid ${good ? 'rgba(74,222,128,0.35)' : 'rgba(248,113,113,0.28)'}`,
      whiteSpace: 'nowrap',
    }}>
      {good ? '✦' : '⚠'} {b.label} {b.value}/10
    </span>
  );
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
      {badges.strengths.map(b => pill(b, true))}
      {badges.weaknesses.map(b => pill(b, false))}
    </div>
  );
}

export function PlayerImg({ player, style }) {
  return (
    <img
      src={`/players/${player.fileKey || player.name?.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'placeholder'}.png`}
      alt={player.name}
      style={style}
      onError={(e) => {
        if (!e.target.dataset.fb1) {
          e.target.dataset.fb1 = 'true';
          e.target.src = player.imageUrl || '/players/placeholder.png';
        } else {
          e.target.src = '/players/placeholder.png';
        }
      }}
    />
  );
}

export function HelpBanner({ text }) {
  return (
    <div style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.10)', borderRadius: 8, padding: '10px 16px', marginBottom: 16, fontSize: 13, color: '#94a3b8', lineHeight: 1.6 }}>
      💡 {text}
    </div>
  );
}

// ─── TOP BAR ──────────────────────────────────────────────────────────────────
export const TopBar = ({ phase, myTeam, onBack, onHome, instruction }) => (
  <div className="topbar">
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      {/* Home button — always visible except on menu */}
      {onHome && (
        <button
          onClick={onHome}
          title="Back to Home"
          style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text2)', width: 34, height: 34, borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}
        >
          🏠
        </button>
      )}
      {/* Back button for phases where it makes sense */}
      {(phase === 'preauction' || phase === 'franchise' || phase === 'tactics') && onBack && (
        <button onClick={onBack} style={{ background: 'transparent', border: '1px solid var(--border)', color: '#fff', width: 34, height: 34, borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>←</button>
      )}
      {myTeam && (
        <img src={TEAM_META[myTeam]?.logo} style={{ width: 32, height: 32, objectFit: 'contain' }} alt="" onError={e => { e.target.style.display = 'none'; }} />
      )}
      <div>
        <div className="display" style={{ fontSize: 20, lineHeight: 1 }}>{myTeam ? TEAM_META[myTeam]?.name : 'IPL SIMULATOR'}</div>
        <div style={{ fontSize: 11, color: 'var(--brand)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1 }}>{phase?.replace(/_/g, ' ')} MODE</div>
      </div>
    </div>
    {instruction && <div style={{ fontSize: 12, color: 'var(--text2)' }}>{instruction}</div>}
  </div>
);

// ─── MAIN MENU ────────────────────────────────────────────────────────────────

// Shared background — cohesive "floodlit night" surface used across every
// non-menu screen: deep navy base + faint pitch-line grid + soft floodlight
// glows (gold from the top, blue from the corner). Ties the whole app to the
// stadium hero on the main menu.
export function PageBackground({ isMenu = false }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, #0a1020 0%, #070b13 55%, #05070d 100%)' }} />
      {/* faint pitch-line grid */}
      <div style={{
        position: 'absolute', inset: 0, opacity: 0.5,
        backgroundImage: 'radial-gradient(rgba(255,255,255,0.035) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }} />
      {/* floodlight glow from top-centre (gold) */}
      <div style={{ position: 'absolute', top: '-24%', left: '50%', transform: 'translateX(-50%)', width: 720, height: 520, background: 'radial-gradient(ellipse at center, rgba(245,196,81,0.10) 0%, transparent 68%)' }} />
      {/* cool floodlight from a corner (blue) */}
      <div style={{ position: 'absolute', bottom: '-16%', right: '-10%', width: 460, height: 460, borderRadius: '50%', background: 'radial-gradient(circle, rgba(91,157,255,0.10) 0%, transparent 70%)' }} />
    </div>
  );
}

// Minimal inline SVG icons (bundled — work offline in the APK, no icon webfont).
function MenuIcon({ name, color }) {
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const paths = {
    gavel:   <><path d="m14 13-7.5 7.5a2.12 2.12 0 0 1-3-3L11 10"/><path d="m16 16 6-6"/><path d="m8 8 6-6"/><path d="m9 7 8 8"/><path d="m21 11-8-8"/></>,
    stadium: <><path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M7 7V5a5 5 0 0 1 10 0v2"/><path d="M8 12h8"/></>,
    sparkle: <><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="m6.3 6.3 2.4 2.4M15.3 15.3l2.4 2.4M17.7 6.3l-2.4 2.4M8.7 15.3l-2.4 2.4"/></>,
    play:    <><polygon points="6 4 20 12 6 20 6 4"/></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

const GAME_MODES = [
  { mode: 'mini',  label: 'Mini Auction',  sub: 'Retain your core · bid the released pool', color: 'var(--gold)',    icon: 'gavel' },
  { mode: 'mega',  label: 'Mega Auction',  sub: 'Full squad reset · every star in the pool', color: 'var(--accent2)', icon: 'stadium' },
  { mode: 'fresh', label: 'Fresh Slate',   sub: 'No retentions · build from zero',           color: 'var(--green)',   icon: 'sparkle' },
];

export const MainMenu = ({ onStart, hasSave, onContinue }) => (
  <div style={{ minHeight: '100vh', position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
    {/* ── Cinematic stadium backdrop ── */}
    <div style={{ position: 'fixed', inset: 0, zIndex: 0 }}>
      <img
        src="/menu/stadium-hero.png"
        alt=""
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 28%' }}
        onError={e => { e.target.style.display = 'none'; }}
      />
      {/* legibility gradient: darken top for title, near-solid navy at the bottom for cards */}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,19,0.82) 0%, rgba(7,11,19,0.28) 26%, rgba(7,11,19,0.52) 54%, rgba(7,11,19,0.94) 82%, #070b13 100%)' }} />
      {/* warm floodlight bloom */}
      <div style={{ position: 'absolute', top: '4%', left: '50%', transform: 'translateX(-50%)', width: 640, height: 380, background: 'radial-gradient(ellipse at center, rgba(245,196,81,0.14) 0%, transparent 70%)' }} />
    </div>

    {/* ── Content ── */}
    <div style={{ position: 'relative', zIndex: 1, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', maxWidth: 480, margin: '0 auto', padding: '46px 22px 30px' }}>
      {/* Brand lockup */}
      <img src="/TeamLogos/IPL.png" alt="IPL" style={{ height: 54, objectFit: 'contain', marginBottom: 18, filter: 'drop-shadow(0 6px 18px rgba(0,0,0,0.6))' }} onError={e => { e.target.style.display = 'none'; }} />

      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '5px 12px', borderRadius: 999, background: 'rgba(245,196,81,0.12)', border: '1px solid rgba(245,196,81,0.35)', marginBottom: 14 }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold)', boxShadow: '0 0 8px var(--gold)' }} />
        <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, fontWeight: 800, color: 'var(--gold)', letterSpacing: '0.22em', textTransform: 'uppercase' }}>Season 2027 · T20 Simulator</span>
      </div>

      <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 82, fontWeight: 900, color: '#fff', letterSpacing: '0.5px', lineHeight: 0.86, textShadow: '0 8px 30px rgba(0,0,0,0.65)', textAlign: 'center' }}>
        IPL<span style={{ color: 'var(--gold)' }}>27</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, marginBottom: 8 }}>
        <span style={{ width: 26, height: 2, background: 'linear-gradient(90deg, transparent, var(--gold))' }} />
        <span style={{ fontFamily: "'Inter', sans-serif", fontSize: 11, fontWeight: 700, color: '#c6d0e0', letterSpacing: '0.34em', textTransform: 'uppercase' }}>Own it · Build it · Win it</span>
        <span style={{ width: 26, height: 2, background: 'linear-gradient(90deg, var(--gold), transparent)' }} />
      </div>

      {/* Mode cards pinned toward the bottom */}
      <div style={{ flex: 1 }} />
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {hasSave && onContinue && (
          <ModeCard color="var(--green)" icon="play" label="Continue Campaign" sub="Resume your 2027 season" onClick={onContinue} featured />
        )}
        {GAME_MODES.map(m => (
          <ModeCard key={m.mode} color={m.color} icon={m.icon} label={m.label} sub={m.sub} onClick={() => onStart(m.mode)} />
        ))}
      </div>

      {/* Franchise logo footer */}
      <div style={{ marginTop: 26, width: '100%' }}>
        <div style={{ textAlign: 'center', fontFamily: "'Inter', sans-serif", fontSize: 10, fontWeight: 700, color: 'var(--text3)', letterSpacing: '0.2em', textTransform: 'uppercase', marginBottom: 12 }}>10 Franchises · One Trophy</div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          {Object.keys(TEAM_META).map(code => (
            <img key={code} src={TEAM_META[code].logo} alt={code} style={{ width: 26, height: 26, objectFit: 'contain', opacity: 0.85, filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.5))' }} onError={e => { e.target.style.display = 'none'; }} />
          ))}
        </div>
      </div>
    </div>
  </div>
);

// ── Premium mode card: frosted glass, accent glow spine, icon tile + arrow ──
function ModeCard({ onClick, color, icon, label, sub, featured = false }) {
  return (
    <button
      onClick={onClick}
      style={{
        position: 'relative', width: '100%', display: 'flex', alignItems: 'center', gap: 15,
        padding: '16px 18px 16px 22px', borderRadius: 16, cursor: 'pointer', textAlign: 'left',
        background: featured
          ? `linear-gradient(100deg, color-mix(in srgb, ${color} 22%, rgba(13,19,30,0.9)), rgba(13,19,30,0.9))`
          : 'rgba(13,19,30,0.78)',
        backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
        border: `1px solid ${featured ? `${color}66` : 'rgba(255,255,255,0.09)'}`,
        boxShadow: featured ? `0 10px 30px ${color}22, inset 0 1px 0 rgba(255,255,255,0.06)` : '0 8px 24px rgba(0,0,0,0.35)',
        overflow: 'hidden', transition: 'transform 0.16s, border-color 0.16s, box-shadow 0.16s',
      }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.borderColor = `${color}88`; e.currentTarget.style.boxShadow = `0 14px 36px ${color}33`; }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.borderColor = featured ? `${color}66` : 'rgba(255,255,255,0.09)'; e.currentTarget.style.boxShadow = featured ? `0 10px 30px ${color}22, inset 0 1px 0 rgba(255,255,255,0.06)` : '0 8px 24px rgba(0,0,0,0.35)'; }}
    >
      <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, background: color, boxShadow: `0 0 14px ${color}` }} />
      <span style={{ width: 46, height: 46, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `color-mix(in srgb, ${color} 18%, transparent)`, border: `1px solid ${color}44`, flexShrink: 0 }}>
        <MenuIcon name={icon} color={color} />
      </span>
      <span style={{ flex: 1 }}>
        <span style={{ display: 'block', fontFamily: "'Sora', sans-serif", fontSize: 17, fontWeight: 700, color: '#fff', letterSpacing: '-0.01em' }}>{label}</span>
        <span style={{ display: 'block', fontFamily: "'Inter', sans-serif", fontSize: 12, color: '#96a2b4', marginTop: 3 }}>{sub}</span>
      </span>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, opacity: 0.9 }}><path d="M5 12h14M13 6l6 6-6 6"/></svg>
    </button>
  );
}

// ─── FRANCHISE SELECTOR ─────────────────────────────────────���─────────────────
// Logo fills the whole card — no name label (per user).
export const FranchiseSelector = ({ onSelect }) => (
  <div style={{ padding: '20px', maxWidth: 900, margin: '0 auto' }}>
    <div className="display" style={{ fontSize: 34, fontWeight: 800, textAlign: 'center', marginBottom: 6 }}>Choose your franchise</div>
    <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--text3)', marginBottom: 28 }}>You will own, build and manage this franchise for the entire 2027 campaign.</div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 16 }}>
      {Object.entries(TEAM_META).map(([code, meta]) => (
        <div
          key={code}
          onClick={() => onSelect(code)}
          title={meta.name}
          style={{
            cursor: 'pointer', aspectRatio: '1/1', display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 14, borderRadius: 18,
            border: `1.5px solid ${meta.color}33`,
            background: `color-mix(in srgb, ${meta.color} 10%, #10141b)`,
            transition: 'all 0.2s',
          }}
          onMouseEnter={e => Object.assign(e.currentTarget.style, { transform: 'translateY(-6px)', borderColor: meta.color, boxShadow: `0 14px 44px ${meta.color}55`, background: `color-mix(in srgb, ${meta.color} 20%, #10141b)` })}
          onMouseLeave={e => Object.assign(e.currentTarget.style, { transform: 'none', borderColor: `${meta.color}33`, boxShadow: 'none', background: `color-mix(in srgb, ${meta.color} 10%, #10141b)` })}
        >
          <img src={meta.logo} alt={meta.name} style={{ width: '100%', height: '100%', objectFit: 'contain', filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.5))' }} onError={e => { e.target.style.display = 'none'; }} />
        </div>
      ))}
    </div>
  </div>
);

// ─── POINTS TABLE ─────────────────────────────────────────────────────────────
export const PointsTableUI = ({ standings, myTeam }) => {
  // F6: scroll the user's row into view when the standings render (e.g. returning
  // from a match).
  const rowRef = useRef(null);
  useEffect(() => { rowRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [standings]);
  return (
  <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
    <table className="tbl">
      <thead>
        <tr>
          <th>Team</th>
          <th className="text-center">P</th>
          <th className="text-center">W</th>
          <th className="text-center">NRR</th>
          <th className="text-center" style={{ color: 'var(--gold)' }}>PTS</th>
        </tr>
      </thead>
      <tbody>
        {[...standings].sort((a, b) => b.pts - a.pts || (b.nrr || 0) - (a.nrr || 0)).map((row, i) => (
          <tr key={row.team} ref={row.team === myTeam ? rowRef : null} style={{ background: row.team === myTeam ? 'var(--brand-dim)' : 'transparent' }}>
            <td>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: row.team === myTeam ? 800 : 600 }}>
                <span className="mono" style={{ color: 'var(--text3)', width: 16 }}>{i + 1}</span>
                <TLogo team={row.team} size={24} />
                <span className="display" style={{ fontSize: 20, color: row.team === myTeam ? 'var(--brand)' : '#fff' }}>{row.team}</span>
                {i < 4 && <span style={{ fontSize: 9, background: 'var(--brand-dim)', color: 'var(--brand)', padding: '1px 5px', borderRadius: 4, fontWeight: 800 }}>Q</span>}
              </div>
            </td>
            <td className="mono text-center" style={{ fontSize: 16 }}>{row.played}</td>
            <td className="mono text-center text-green" style={{ fontSize: 16 }}>{row.won}</td>
            <td className="mono text-center" style={{ color: (row.nrr || 0) >= 0 ? 'var(--green)' : 'var(--red)', fontSize: 14 }}>
              {(row.nrr || 0) >= 0 ? '+' : ''}{(row.nrr || 0).toFixed(3)}
            </td>
            <td className="mono text-center" style={{ fontWeight: 900, color: 'var(--gold)', fontSize: 18 }}>{row.pts}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
  );
};

// ─── SQUAD DASHBOARD ──────────────────────────────────────────────────────────
const ROLE_COLORS = { BAT: '#4CAF50', WK: '#9C27B0', AR: '#FF9800', BOWL: '#F44336' };
const ROLE_LABELS = { BAT: 'Batter', WK: 'WK', AR: 'All-Rounder', BOWL: 'Bowler' };
const MAX_XI_OVERSEAS = 4;

// ─── XI / BENCH EDITOR (B5) ────────────────────────────────────────────────────
// Playing XI (ordered = batting order) + Bench. Tap-to-swap, NO drag-and-drop:
//   • tap a player to select it (highlight); tap another to SWAP them (works
//     XI↔XI reorder and XI↔bench substitution);
//   • tap an empty XI slot with a bench player selected to fill it;
//   • ✕ on an XI slot sends that player to the bench (slot stays empty — no auto-fill).
// Enforces max 4 overseas in the XI. State (the id array) lives in App.jsx (Q6:
// this is the persisted squad-screen default; match-day is a separate override).
export function XIEditor({ squad, xi, onChange, brand = 'var(--brand)' }) {
  const [sel, setSel]   = useState(null); // { area:'xi'|'bench', idx?, id }
  const [warn, setWarn] = useState('');
  const byId = {}; squad.forEach(p => { byId[p.id] = p; });
  const xiIds  = (xi || []).filter(id => byId[id]);          // drop released/missing
  const bench  = squad.filter(p => !xiIds.includes(p.id));
  const osInXI = xiIds.filter(id => byId[id]?.overseas).length;

  const flash = (m) => { setWarn(m); setTimeout(() => setWarn(''), 2200); };
  const clear = () => setSel(null);

  const swapPositions = (i, j) => {
    const ids = [...xiIds]; [ids[i], ids[j]] = [ids[j], ids[i]]; onChange(ids); clear();
  };
  const putBenchAt = (benchId, idx) => {
    const outId = xiIds[idx];
    const delta = (byId[benchId]?.overseas ? 1 : 0) - (outId && byId[outId]?.overseas ? 1 : 0);
    if (osInXI + delta > MAX_XI_OVERSEAS) { flash(`Max ${MAX_XI_OVERSEAS} overseas players in the XI`); clear(); return; }
    const ids = [...xiIds]; ids[idx] = benchId; onChange(ids); clear();
  };
  const addBench = (benchId) => {
    if (xiIds.length >= 11) { flash('XI already has 11 — swap instead'); clear(); return; }
    if ((byId[benchId]?.overseas ? 1 : 0) + osInXI > MAX_XI_OVERSEAS) { flash(`Max ${MAX_XI_OVERSEAS} overseas players in the XI`); clear(); return; }
    onChange([...xiIds, benchId]); clear();
  };
  const removeAt = (idx) => { const ids = [...xiIds]; ids.splice(idx, 1); onChange(ids); clear(); };

  const moveToEnd = (from) => { const ids = [...xiIds]; const [m] = ids.splice(from, 1); ids.push(m); onChange(ids); clear(); };
  const tapXI = (idx) => {
    const id = xiIds[idx];
    if (!sel) { if (id) setSel({ area: 'xi', idx, id }); return; }
    if (sel.area === 'xi') {
      if (sel.idx === idx) { clear(); return; }
      if (id) swapPositions(sel.idx, idx);  // both filled → reorder swap
      else moveToEnd(sel.idx);               // empty trailing slot → move to end (no sparse array)
    } else {
      if (id) putBenchAt(sel.id, idx); else addBench(sel.id);
    }
  };
  const tapBench = (id) => {
    if (!sel) { setSel({ area: 'bench', id }); return; }
    if (sel.area === 'xi') { putBenchAt(id, sel.idx); }
    else if (sel.id === id) clear();
    else setSel({ area: 'bench', id });
  };

  const isSel = (area, key) => sel && sel.area === area && (area === 'xi' ? sel.idx === key : sel.id === key);
  const rowBase = { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 8, cursor: 'pointer', fontSize: 12, transition: 'all .12s' };

  const slots = Array.from({ length: 11 }, (_, i) => xiIds[i] || null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: 0.5, textTransform: 'uppercase' }}>Playing XI &amp; Bench</div>
        <div style={{ fontSize: 11, color: osInXI > MAX_XI_OVERSEAS ? 'var(--red)' : 'var(--text3)', fontWeight: 700 }}>
          {xiIds.length}/11 · {osInXI}/{MAX_XI_OVERSEAS} overseas
        </div>
      </div>
      {warn && <div style={{ fontSize: 11, color: 'var(--red)', fontWeight: 700 }}>⚠ {warn}</div>}
      <div style={{ fontSize: 10, color: 'var(--text3)' }}>Tap a player, then tap another to swap. Tap an empty slot to add from the bench. ✕ benches a player.</div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        {/* Playing XI */}
        <div>
          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text3)', textTransform: 'uppercase', marginBottom: 6 }}>Playing XI (batting order)</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {slots.map((id, idx) => {
              const p = id ? byId[id] : null;
              const selected = isSel('xi', idx);
              return (
                <div key={idx} onClick={() => tapXI(idx)}
                  style={{ ...rowBase, background: selected ? `${brand}33` : p ? 'var(--surface2)' : 'transparent',
                    border: selected ? `1px solid ${brand}` : p ? '1px solid var(--border)' : '1px dashed var(--border2)',
                    opacity: p ? 1 : 0.6 }}>
                  <span style={{ width: 16, fontWeight: 900, color: 'var(--text3)' }}>{idx + 1}</span>
                  {p ? (
                    <>
                      <span style={{ flex: 1, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {p.overseas && '✈️ '}{p.name}
                      </span>
                      <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 800 }}>{p.role}</span>
                      <span onClick={(e) => { e.stopPropagation(); removeAt(idx); }} title="Send to bench"
                        style={{ fontSize: 12, color: 'var(--text3)', padding: '0 4px', fontWeight: 900 }}>✕</span>
                    </>
                  ) : (
                    <span style={{ flex: 1, fontStyle: 'italic', color: 'var(--text3)' }}>Empty — tap to fill</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        {/* Bench */}
        <div>
          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text3)', textTransform: 'uppercase', marginBottom: 6 }}>Bench ({bench.length})</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {bench.map(p => {
              const selected = isSel('bench', p.id);
              return (
                <div key={p.id} onClick={() => tapBench(p.id)}
                  style={{ ...rowBase, background: selected ? `${brand}33` : 'var(--surface2)', border: selected ? `1px solid ${brand}` : '1px solid var(--border)' }}>
                  <span style={{ flex: 1, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {p.overseas && '✈️ '}{p.name}
                  </span>
                  <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 800 }}>{p.role}</span>
                </div>
              );
            })}
            {bench.length === 0 && <div style={{ fontSize: 11, color: 'var(--text3)', fontStyle: 'italic' }}>No bench players</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── JERSEY HERO CARD ─────────────────────────────────────────────────────────
// Chosen design: hero header = big player image + franchise logo + current price
// ONLY (no rating). Body = name/role, one strength + one weakness (from
// tactics_db), IPL 2026 stat line, and Form + Fatigue meters.
const cr2 = n => `₹${Number(n || 0).toFixed(2)}Cr`;
function Meter({ label, pct, value, color }) {
  return (
    <div style={{ flex: 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text2)' }}>{label}</span>
        <span style={{ fontSize: 10, fontWeight: 700, color }}>{value}</span>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 3 }} />
      </div>
    </div>
  );
}

export function JerseyHeroCard({ player, onRelease, released, onClick }) {
  const teamColor = TEAM_META[player.team]?.color || ROLE_COLORS[player.role] || 'var(--brand)';
  const strength = getStrength(player);
  const weakness = getWeakness(player);
  const form = getFormPct(player), fat = getFatiguePct(player);
  const isBowler = player.role === 'BOWL';
  const stat1 = isBowler
    ? { v: player.ipl26Wkts ?? '—', l: "Wkts '26" }
    : { v: player.ipl26Runs ?? '—', l: "Runs '26" };
  return (
    <div
      onClick={onClick}
      style={{ borderRadius: 18, overflow: 'hidden', position: 'relative', cursor: onClick ? 'pointer' : 'default',
        background: '#0e131b', border: released ? '2px solid var(--red)' : '1px solid rgba(255,255,255,0.09)',
        opacity: released ? 0.55 : 1, display: 'flex', flexDirection: 'column' }}>
      {/* ── HERO: image + logo + price only, as large as possible ── */}
      <div style={{ position: 'relative', height: 168, background: `linear-gradient(180deg, ${teamColor} 0%, color-mix(in srgb, ${teamColor} 55%, #0e131b) 55%, #0e131b 100%)` }}>
        <img src={TEAM_META[player.team]?.logo} alt="" style={{ position: 'absolute', top: 10, left: 12, width: 34, height: 34, objectFit: 'contain', zIndex: 2, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))' }} onError={e => { e.target.style.display = 'none'; }} />
        {player.overseas && <span style={{ position: 'absolute', top: 14, right: 12, fontSize: 11, zIndex: 2 }} title="Overseas">✈️</span>}
        <PlayerImg player={player} style={{ position: 'absolute', right: 6, bottom: 0, height: 158, width: '68%', objectFit: 'cover', objectPosition: 'top center', filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.5))' }} />
        <div style={{ position: 'absolute', left: 14, bottom: 12, zIndex: 2 }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', color: 'rgba(255,255,255,0.85)', textTransform: 'uppercase' }}>Price</div>
          <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 26, fontWeight: 800, color: '#fff', lineHeight: 1, textShadow: '0 2px 6px rgba(0,0,0,0.5)' }}>{cr2(player.salary || player.basePrice)}</div>
        </div>
      </div>

      {/* ── BODY ── */}
      <div style={{ padding: '12px 14px 14px', display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        <div>
          <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 17, fontWeight: 700, color: '#fff', lineHeight: 1.1 }}>{player.name}</div>
          <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2 }}>{ROLE_LABELS[player.role]}{player.overseas ? ' · Overseas' : ''}</div>
        </div>

        {(strength || weakness) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {strength && (
              <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', padding: '7px 9px', borderRadius: 9, background: 'rgba(34,224,163,0.08)' }}>
                <span style={{ color: 'var(--brand)', fontSize: 13, marginTop: 1, fontWeight: 800 }}>↑</span>
                <span style={{ fontSize: 11.5, lineHeight: 1.4, color: '#cfe9df' }}><b style={{ color: 'var(--brand)' }}>Strength</b> — {strength}</span>
              </div>
            )}
            {weakness && (
              <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', padding: '7px 9px', borderRadius: 9, background: 'rgba(248,113,113,0.08)' }}>
                <span style={{ color: 'var(--red)', fontSize: 13, marginTop: 1, fontWeight: 800 }}>↓</span>
                <span style={{ fontSize: 11.5, lineHeight: 1.4, color: '#f0d0d0' }}><b style={{ color: 'var(--red)' }}>Weakness</b> — {weakness}</span>
              </div>
            )}
          </div>
        )}

        {/* IPL 2026 stat line */}
        <div style={{ display: 'flex', gap: 8, borderTop: '1px solid rgba(255,255,255,0.08)', borderBottom: '1px solid rgba(255,255,255,0.08)', padding: '9px 0' }}>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 16, fontWeight: 700, color: '#fff' }}>{stat1.v}</div>
            <div style={{ fontSize: 8.5, color: 'var(--text3)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>{stat1.l}</div>
          </div>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 16, fontWeight: 700, color: '#fff' }}>{player.ipl26Mat ?? '—'}</div>
            <div style={{ fontSize: 8.5, color: 'var(--text3)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Matches</div>
          </div>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 16, fontWeight: 700, color: isBowler ? '#fff' : 'var(--brand)' }}>{isBowler ? (player.ipl26Runs ?? '—') : (player.ipl26Wkts ?? '—')}</div>
            <div style={{ fontSize: 8.5, color: 'var(--text3)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>{isBowler ? "Runs '26" : "Wkts '26"}</div>
          </div>
        </div>

        {/* Form + Fatigue meters */}
        <div style={{ display: 'flex', gap: 14 }}>
          <Meter label="Form" pct={form} value={formLabel(form)} color={form >= 62 ? 'var(--brand)' : form >= 45 ? 'var(--gold)' : 'var(--red)'} />
          <Meter label="Fatigue" pct={fat} value={fatigueLabel(fat)} color={fat >= 70 ? 'var(--red)' : fat >= 40 ? 'var(--gold)' : 'var(--brand)'} />
        </div>

        {onRelease && (
          <button onClick={e => { e.stopPropagation(); onRelease(player.id); }}
            style={{ width: '100%', marginTop: 2, padding: '7px 0', fontSize: 10, fontWeight: 800, borderRadius: 7, border: 'none', cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.06em',
              background: released ? 'rgba(248,113,113,0.15)' : 'rgba(255,255,255,0.07)', color: released ? 'var(--red)' : 'var(--text2)' }}>
            {released ? '✕ Released' : 'Release'}
          </button>
        )}
      </div>
    </div>
  );
}

export const SquadDashboard = ({ squad, purse, onReleaseToggle, onProceed, showWeaknesses, activeModeConfig, xi, onXIChange, brand }) => {
  const kept    = squad.filter(p => !p.dropped);
  const osCount = kept.filter(p => p.overseas).length;
  // B3: aggregate weaknesses over the CURRENT XI when an XI is being planned,
  // else the whole squad. Recomputes live as the XI changes.
  const xiPlayers = (xi && xi.length) ? xi.map(id => squad.find(p => p.id === id)).filter(Boolean) : squad;
  const roles   = [
    { id: 'BAT',  title: 'BATTERS',        c: ROLE_COLORS.BAT  },
    { id: 'WK',   title: 'WICKET-KEEPERS', c: ROLE_COLORS.WK   },
    { id: 'AR',   title: 'ALL-ROUNDERS',   c: ROLE_COLORS.AR   },
    { id: 'BOWL', title: 'BOWLERS',        c: ROLE_COLORS.BOWL },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {onReleaseToggle && (
        <HelpBanner text="Review your retained squad. Click Release on any player to send them back to the pool — their salary returns to your purse. Click again to retain. Lock when ready." />
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
        <div className="card" style={{ textAlign: 'center', margin: 0 }}>
          <div className="label">Remaining Purse</div>
          <div className="mono display" style={{ fontSize: 32, color: purse < 0 ? 'var(--red)' : 'var(--brand)' }}>{cr(purse)}</div>
        </div>
        <div className="card" style={{ textAlign: 'center', margin: 0 }}>
          <div className="label">Squad</div>
          <div className="mono display" style={{ fontSize: 32 }}>{kept.length}/25</div>
          <div style={{ color: osCount > 8 ? 'var(--red)' : 'var(--text3)', fontSize: 11, fontWeight: 700 }}>{osCount}/8 Overseas</div>
        </div>
        {activeModeConfig && (
          <div className="card" style={{ textAlign: 'center', margin: 0 }}>
            <div className="label">Mode</div>
            <div className="display" style={{ fontSize: 16, color: 'var(--brand)', marginTop: 4 }}>{activeModeConfig.label}</div>
            {/* B6: mode-appropriate copy (mini is release-based, not "max 6 retentions") */}
            <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>{activeModeConfig.squadNote || `Max ${activeModeConfig.maxRetentions} retentions`}</div>
          </div>
        )}
      </div>

      {onXIChange && (
        <XIEditor squad={kept} xi={xi} onChange={onXIChange} brand={brand} />
      )}

      {showWeaknesses && getSquadWeaknesses(xiPlayers).length > 0 && (
        <div className="card" style={{ background: 'var(--red-dim)', borderColor: 'var(--red)', margin: 0 }}>
          <div className="label" style={{ color: 'var(--red)', marginBottom: 10 }}>⚠️ {xi && xi.length ? 'Playing XI' : 'Squad'} Warnings</div>
          {getSquadWeaknesses(xiPlayers).map((w, i) => <div key={i} style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>• {w}</div>)}
        </div>
      )}

      {roles.map(r => {
        const pList = squad.filter(p => p.role === r.id);
        if (!pList.length) return null;
        return (
          <div key={r.id}>
            <div className="display" style={{ fontSize: 20, color: r.c, borderBottom: `2px solid ${r.c}30`, paddingBottom: 6, marginBottom: 14 }}>
              {r.title} <span style={{ color: 'var(--text3)', fontSize: 14 }}>({pList.length})</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 16 }}>
              {pList.map(p => (
                <JerseyHeroCard
                  key={p.id}
                  player={p}
                  released={p.dropped}
                  onRelease={onReleaseToggle ? onReleaseToggle : undefined}
                />
              ))}
            </div>
          </div>
        );
      })}

      {onProceed && (
        <button
          className="btn btn-primary btn-full mt-16"
          style={{ height: 56, fontSize: 16 }}
          disabled={kept.length < 11 || kept.length > 25 || osCount > 8}
          onClick={onProceed}
        >
          Confirm Roster &amp; Generate Season Schedule
        </button>
      )}
    </div>
  );
};
