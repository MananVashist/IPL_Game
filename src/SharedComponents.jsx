// src/SharedComponents.jsx
import React, { useState, useRef, useEffect } from 'react';
import { TEAM_META, getSquadWeaknesses } from './Data';
import { getAuctionBadges } from './EngineUtils';
import { getFormPct, getFatiguePct, formLabel, fatigueLabel } from './tactics';

const cr = n => `₹${Number(n || 0).toFixed(2)}Cr`;

// ─── FRANCHISE-COLOUR ACCENT ──────────────────────────────────────────────────
// Raw TEAM_META colours (e.g. CSK yellow #facc15) are tuned for logos and
// crests on a dark surface — used directly as --brand on the light theme, most
// fail WCAG AA text contrast against white. Darken toward a 4.5:1-safe shade,
// preserving hue and boosting saturation so the accent still reads as "that
// team's colour" rather than a desaturated grey. Same value covers both
// text-on-white and white-text-on-fill, since both are contrast(colour, white).
function hexToHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s * 100, l * 100];
}
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = x => Math.round(255 * x).toString(16).padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}
function relativeLuminance(hex) {
  const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(parseInt(hex.slice(1, 3), 16)) + 0.7152 * f(parseInt(hex.slice(3, 5), 16)) + 0.0722 * f(parseInt(hex.slice(5, 7), 16));
}
function contrastRatio(hexA, hexB) {
  const [a, b] = [relativeLuminance(hexA), relativeLuminance(hexB)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}
const accentCache = new Map();
function computeAccent(hex, target) {
  const [h, rawS] = hexToHsl(hex);
  const s = Math.max(rawS, 55);
  let l = 45, out = hslToHex(h, s, l);
  while (contrastRatio(out, '#ffffff') < target && l > 10) { l -= 1; out = hslToHex(h, s, l); }
  return out;
}
export function getTeamAccent(hex) {
  if (!hex) return hex;
  const key = `4.5:${hex}`;
  if (!accentCache.has(key)) accentCache.set(key, computeAccent(hex, 4.5));
  return accentCache.get(key);
}
// Hover/active shade — one notch darker (7:1) than the base accent, same hue.
export function getTeamAccentDeep(hex) {
  if (!hex) return hex;
  const key = `7:${hex}`;
  if (!accentCache.has(key)) accentCache.set(key, computeAccent(hex, 7));
  return accentCache.get(key);
}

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
              <div style={{ position: 'absolute', bottom: '100%', left: 0, zIndex: 999, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', width: 200, fontSize: 11, color: 'var(--text2)', lineHeight: 1.5, marginBottom: 4, boxShadow: 'var(--shadow)', pointerEvents: 'none' }}>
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
        <span style={{ fontSize: 9, fontWeight: 700, padding: '3px 8px', borderRadius: 4, background: 'var(--surface2)', color: 'var(--text3)', border: '1px solid var(--border)' }}>
          Limited data
        </span>
      </div>
    );
  }
  const pill = (b, good) => (
    <span key={(good ? 's' : 'w') + b.label} style={{
      fontSize: 9, fontWeight: 800, padding: '3px 7px', borderRadius: 4,
      background: good ? 'var(--brand-dim)' : 'var(--red-dim)',
      color: good ? 'var(--brand-deep)' : 'var(--red)',
      border: `1px solid ${good ? '#d3e0d8' : '#ecd8d6'}`,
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

// Same normalisation as P() in Data.js — collapse RUNS of punctuation, or
// "T. Natarajan" asks for t--natarajan.png and silently 404s to the placeholder.
const imgKey = name => (name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function PlayerImg({ player, style }) {
  return (
    <img
      src={`/players/${player.fileKey || imgKey(player.name) || 'placeholder'}.png`}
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
    <div style={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 16px', marginBottom: 16, fontSize: 13, color: 'var(--text2)', lineHeight: 1.6 }}>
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
        <button onClick={onBack} style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text)', width: 34, height: 34, borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>←</button>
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

// The page background (paper + dot grid + team watermark) is painted once by
// `.dynamic-bg` in App.jsx, which sits at z-index -1 behind all content.

// Minimal inline SVG icons (bundled — work offline in the APK, no icon webfont).
function MenuIcon({ name, color }) {
  // stroke goes through `style` (not the presentation attribute) so callers can
  // pass a CSS custom property such as var(--brand).
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', style: { stroke: color }, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const paths = {
    gavel:   <><path d="m14 13-7.5 7.5a2.12 2.12 0 0 1-3-3L11 10"/><path d="m16 16 6-6"/><path d="m8 8 6-6"/><path d="m9 7 8 8"/><path d="m21 11-8-8"/></>,
    stadium: <><path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M7 7V5a5 5 0 0 1 10 0v2"/><path d="M8 12h8"/></>,
    sparkle: <><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="m6.3 6.3 2.4 2.4M15.3 15.3l2.4 2.4M17.7 6.3l-2.4 2.4M8.7 15.3l-2.4 2.4"/></>,
    play:    <><polygon points="6 4 20 12 6 20 6 4"/></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

const GAME_MODES = [
  { mode: 'mini',  label: 'Mini auction',  short: 'Mini',  sub: 'Retain your core, bid the released pool', icon: 'gavel' },
  { mode: 'mega',  label: 'Mega auction',  short: 'Mega',  sub: 'Full squad reset, every star in the pool', icon: 'stadium' },
  { mode: 'fresh', label: 'Fresh slate',   short: 'Fresh', sub: 'No retentions, build from zero',           icon: 'sparkle' },
];

// "Poster" menu: soft tinted masthead over a plain list of modes. No dark fills.
export const MainMenu = ({ onStart, hasSave, onContinue }) => (
  <div style={{ minHeight: '100vh', position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', overflow: 'hidden' }}>
    <div style={{ width: '100%', maxWidth: 460, display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {/* Masthead — soft tint block, dark type */}
      <div style={{ background: 'var(--surface2)', padding: '34px 22px 28px' }}>
        <img src="/TeamLogos/IPL.png" alt="IPL" style={{ height: 40, objectFit: 'contain', marginBottom: 14, display: 'block' }} onError={e => { e.target.style.display = 'none'; }} />
        <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, fontWeight: 600, color: 'var(--text3)', letterSpacing: '0.26em', textTransform: 'uppercase' }}>
          Indian Premier League
        </div>
        <div className="display" style={{ fontSize: 56, fontWeight: 700, color: 'var(--text)', letterSpacing: '-2.5px', lineHeight: 0.92, margin: '10px 0 0' }}>
          2027
        </div>
        <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 14, color: 'var(--text2)', marginTop: 9 }}>
          Own it. Build it. Win it.
        </div>
      </div>

      {/* Mode list */}
      <div style={{ background: 'var(--surface)', flex: 1, borderTop: '1px solid var(--border)' }}>
        {GAME_MODES.map(m => (
          <ModeRow key={m.mode} icon={m.icon} label={m.label} sub={m.sub} onClick={() => onStart(m.mode)} />
        ))}

        {hasSave && onContinue && (
          <div style={{ padding: '16px 20px 20px' }}>
            <button
              onClick={onContinue}
              style={{
                width: '100%', padding: 13, borderRadius: 8, cursor: 'pointer',
                background: 'var(--brand-dim)', border: '1px solid #c3d3c9',
                fontFamily: "'Inter', sans-serif", fontSize: 13, fontWeight: 700, color: 'var(--brand-deep)',
                transition: 'background 0.16s',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = '#e2eae5'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'var(--brand-dim)'; }}
            >
              Continue campaign
            </button>
          </div>
        )}

        {/* Franchise logo footer */}
        <div style={{ display: 'flex', gap: 9, justifyContent: 'center', flexWrap: 'wrap', padding: '6px 20px 30px' }}>
          {Object.keys(TEAM_META).map(code => (
            <img key={code} src={TEAM_META[code].logo} alt="" style={{ width: 24, height: 24, objectFit: 'contain', opacity: 0.55 }} onError={e => { e.target.style.display = 'none'; }} />
          ))}
        </div>
      </div>
    </div>
  </div>
);

// ── Mode row: soft icon tile + label + chevron. Flat, no spine, no dark tint. ──
function ModeRow({ onClick, icon, label, sub }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: 13,
        padding: '15px 20px', cursor: 'pointer', textAlign: 'left',
        background: 'transparent', border: 'none', borderBottom: '1px solid var(--border2)',
        transition: 'background 0.16s',
      }}
      onMouseEnter={e => { e.currentTarget.style.background = 'var(--brand-dim)'; }}
      onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
    >
      <span style={{ width: 34, height: 34, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--brand-dim)', flexShrink: 0 }}>
        <MenuIcon name={icon} color="var(--brand)" />
      </span>
      <span style={{ flex: 1 }}>
        <span style={{ display: 'block', fontFamily: "'Inter', sans-serif", fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{label}</span>
        <span style={{ display: 'block', fontFamily: "'Inter', sans-serif", fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{sub}</span>
      </span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#b7bfbb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><path d="m9 18 6-6-6-6"/></svg>
    </button>
  );
}

// ─── FRANCHISE SELECTOR ───────────────────────────────────────────────────────
// "Franchise first": the mode picked on the menu shows as a segmented toggle
// (still changeable here), then the crest grid. Logo fills the whole card — no
// name label (per user). Tap a crest to select, then confirm — selection is a
// season-long commitment, so it is deliberately two-step.
export const FranchiseSelector = ({ onSelect, gameMode, onModeChange }) => {
  const [picked, setPicked] = useState(null);
  const pickedName = picked ? TEAM_META[picked]?.name : null;

  // No horizontal padding — `.screen` already insets by 16px, and stacking a
  // second 20px inset pushed the crest grid below the 3-column threshold.
  return (
    <div style={{ padding: '4px 0 20px', maxWidth: 560, margin: '0 auto' }}>
      <div style={{ fontFamily: "'Inter', sans-serif", fontSize: 10, fontWeight: 600, color: 'var(--text3)', letterSpacing: '0.26em', textTransform: 'uppercase' }}>
        Season
      </div>
      <div className="display" style={{ fontSize: 42, fontWeight: 700, color: 'var(--text)', letterSpacing: '-2px', lineHeight: 0.95, marginBottom: 18 }}>
        2027
      </div>

      {/* Mode toggle — reflects the menu choice, still changeable */}
      {gameMode && onModeChange && (
        <div style={{ display: 'flex', background: 'var(--surface2)', borderRadius: 9, padding: 3, marginBottom: 22 }}>
          {GAME_MODES.map(m => {
            const on = m.mode === gameMode;
            return (
              <button
                key={m.mode}
                onClick={() => onModeChange(m.mode)}
                style={{
                  flex: 1, padding: '11px 7px', minHeight: 40, borderRadius: 6, cursor: 'pointer', border: 'none',
                  background: on ? 'var(--surface)' : 'transparent',
                  fontFamily: "'Inter', sans-serif", fontSize: 12, fontWeight: on ? 700 : 500,
                  color: on ? 'var(--text)' : 'var(--text2)',
                  boxShadow: on ? '0 1px 2px rgba(30,37,35,0.06)' : 'none',
                  transition: 'all 0.16s',
                }}
              >
                {m.short}
              </button>
            );
          })}
        </div>
      )}

      <div className="label" style={{ marginBottom: 11 }}>Choose your franchise</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 8 }}>
        {Object.entries(TEAM_META).map(([code, meta]) => {
          const on = picked === code;
          return (
            <div
              key={code}
              onClick={() => setPicked(code)}
              title={meta.name}
              style={{
                cursor: 'pointer', aspectRatio: '1/1', display: 'flex', alignItems: 'center', justifyContent: 'center',
                padding: 12, borderRadius: 9, background: 'var(--surface)',
                border: on ? '2px solid var(--brand)' : '1px solid var(--border)',
                transition: 'border-color 0.16s, transform 0.16s',
              }}
              onMouseEnter={e => { if (!on) e.currentTarget.style.borderColor = '#c3d3c9'; }}
              onMouseLeave={e => { if (!on) e.currentTarget.style.borderColor = 'var(--border)'; }}
            >
              <img src={meta.logo} alt={meta.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} onError={e => { e.target.style.display = 'none'; }} />
            </div>
          );
        })}
      </div>

      <button
        onClick={() => picked && onSelect(picked)}
        disabled={!picked}
        style={{
          width: '100%', marginTop: 18, padding: 14, borderRadius: 8, border: 'none',
          cursor: picked ? 'pointer' : 'not-allowed',
          background: picked ? 'var(--brand)' : 'var(--surface2)',
          color: picked ? '#fff' : 'var(--text3)',
          fontFamily: "'Inter', sans-serif", fontSize: 14, fontWeight: 700,
          transition: 'background 0.16s',
        }}
      >
        {picked ? `Start with ${pickedName}` : 'Select a franchise'}
      </button>
    </div>
  );
};

// ─── POINTS TABLE ─────────────────────────────────────────────────────────────
export const PointsTableUI = ({ standings, myTeam }) => {
  // F6: scroll the user's row into view when the standings render (e.g. returning
  // from a match).
  const rowRef = useRef(null);
  useEffect(() => { rowRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [standings]);
  const sorted = [...standings].sort((a, b) => b.pts - a.pts || (b.nrr || 0) - (a.nrr || 0));
  return (
  <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
    <table className="tbl" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
      <thead>
        <tr>
          <th style={{ paddingLeft: 16 }}>Team</th>
          <th className="text-center">P</th>
          <th className="text-center">W</th>
          <th className="text-center">L</th>
          <th className="text-center">NRR</th>
          <th className="text-center" style={{ color: 'var(--gold)' }}>PTS</th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((row, i) => (
          <React.Fragment key={row.team}>
            <tr ref={row.team === myTeam ? rowRef : null} style={{ background: row.team === myTeam ? 'var(--brand-dim)' : 'transparent' }}>
              <td style={{ paddingLeft: 16, paddingTop: 12, paddingBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontWeight: row.team === myTeam ? 800 : 600 }}>
                  <span className="mono" style={{
                    width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 11, fontWeight: 800,
                    background: i < 4 ? 'var(--brand-dim)' : 'var(--surface2)',
                    color: i < 4 ? 'var(--brand)' : 'var(--text3)',
                  }}>{i + 1}</span>
                  <TLogo team={row.team} size={26} />
                  <span className="display" style={{ fontSize: 18, color: row.team === myTeam ? 'var(--brand)' : 'var(--text)' }}>{row.team}</span>
                </div>
              </td>
              <td className="mono text-center" style={{ fontSize: 15, color: 'var(--text2)' }}>{row.played}</td>
              <td className="mono text-center text-green" style={{ fontSize: 15 }}>{row.won}</td>
              <td className="mono text-center" style={{ fontSize: 15, color: 'var(--text2)' }}>{row.lost || 0}</td>
              <td className="mono text-center" style={{ color: (row.nrr || 0) >= 0 ? 'var(--green)' : 'var(--red)', fontSize: 13 }}>
                {(row.nrr || 0) >= 0 ? '+' : ''}{(row.nrr || 0).toFixed(3)}
              </td>
              <td className="mono text-center" style={{ fontWeight: 900, color: 'var(--gold)', fontSize: 18 }}>{row.pts}</td>
            </tr>
            {/* Playoff cutoff line — the qualification boundary is a much clearer
                signal as a divider than a small per-row "Q" badge. */}
            {i === 3 && (
              <tr>
                <td colSpan={6} style={{ padding: 0, borderTop: '2px dashed var(--brand)', position: 'relative' }}>
                  <span style={{ position: 'absolute', right: 16, top: -9, fontSize: 9, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--brand)', background: 'var(--surface)', padding: '0 8px' }}>
                    Playoff line
                  </span>
                </td>
              </tr>
            )}
          </React.Fragment>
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
      <div style={{ height: 6, borderRadius: 3, background: 'var(--surface2)', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 3 }} />
      </div>
    </div>
  );
}

export function JerseyHeroCard({ player, team, onRelease, released, onClick }) {
  // B1 🔁 GUARD: the hue and the logo must follow the player's FRANCHISE, never
  // their role. Players in SQUADS_BASE_DATA carry no `team` field, so reading
  // player.team alone silently fell through to ROLE_COLORS (reintroducing the
  // role-coloured cards B1 fixed) and rendered <img src={undefined}> for the
  // logo. The owning screen passes `team` down; player.team covers pool cards.
  const teamCode  = player.team || team;
  const teamMeta  = TEAM_META[teamCode];
  const teamColor = teamMeta?.color || 'var(--brand)';
  const form = getFormPct(player), fat = getFatiguePct(player);
  const isBowler = player.role === 'BOWL';
  const stat1 = isBowler
    ? { v: player.ipl26Wkts ?? '—', l: "Wkts '26" }
    : { v: player.ipl26Runs ?? '—', l: "Runs '26" };
  return (
    <div
      onClick={onClick}
      style={{ borderRadius: 18, overflow: 'hidden', position: 'relative', cursor: onClick ? 'pointer' : 'default',
        background: 'var(--surface)', border: released ? '2px solid var(--red)' : '1px solid var(--border)',
        opacity: released ? 0.55 : 1, display: 'flex', flexDirection: 'column' }}>
      {/* ── HERO: franchise-colour band with image + logo only. Price lives in
           the body — on a light card there is no team colour that reads with
           both light and dark price text. ── */}
      <div style={{ position: 'relative', height: 168, background: `linear-gradient(180deg, ${teamColor} 0%, color-mix(in srgb, ${teamColor} 72%, #ffffff) 100%)` }}>
        {teamMeta?.logo && (
          <img src={teamMeta.logo} alt="" style={{ position: 'absolute', top: 10, left: 12, width: 34, height: 34, objectFit: 'contain', zIndex: 2, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.28))' }} onError={e => { e.target.style.display = 'none'; }} />
        )}
        {player.overseas && <span style={{ position: 'absolute', top: 14, right: 12, fontSize: 11, zIndex: 2 }} title="Overseas">✈️</span>}
        <PlayerImg player={player} style={{ position: 'absolute', right: 6, bottom: 0, height: 158, width: '68%', objectFit: 'cover', objectPosition: 'top center', filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.28))' }} />
      </div>

      {/* ── BODY ── */}
      <div style={{ padding: '12px 14px 14px', display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 17, fontWeight: 700, color: 'var(--text)', lineHeight: 1.1 }}>{player.name}</div>
            <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2 }}>{ROLE_LABELS[player.role]}{player.overseas ? ' · Overseas' : ''}</div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div className="label" style={{ fontSize: 9 }}>Price</div>
            <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 18, fontWeight: 800, color: 'var(--gold)', lineHeight: 1.1 }}>{cr2(player.salary || player.basePrice)}</div>
          </div>
        </div>

        {/* Traits, not tactics_db prose: traits are what MatchEngine.resolveTraitAndRatingMatchups
             actually reads (91% pool coverage, 20/21 wired); the old strength/weakness
             text was tactics_db.json prose — 45% of the pool shared one of 3 sentences,
             and the trigger taxonomy it referenced is dead code the engine never calls. */}
        <TraitBadges traits={player.traits} />

        {/* IPL 2026 stat line */}
        <div style={{ display: 'flex', gap: 8, borderTop: '1px solid var(--border2)', borderBottom: '1px solid var(--border2)', padding: '9px 0' }}>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{stat1.v}</div>
            <div style={{ fontSize: 8.5, color: 'var(--text3)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>{stat1.l}</div>
          </div>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{player.ipl26Mat ?? '—'}</div>
            <div style={{ fontSize: 8.5, color: 'var(--text3)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Matches</div>
          </div>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 16, fontWeight: 700, color: isBowler ? 'var(--text)' : 'var(--brand-deep)' }}>{isBowler ? (player.ipl26Runs ?? '—') : (player.ipl26Wkts ?? '—')}</div>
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
              background: released ? 'var(--red-dim)' : 'var(--surface2)', color: released ? 'var(--red)' : 'var(--text2)' }}>
            {released ? '✕ Released' : 'Release'}
          </button>
        )}
      </div>
    </div>
  );
}

export const SquadDashboard = ({ squad, purse, onReleaseToggle, onProceed, proceedLabel, showWeaknesses, activeModeConfig, xi, onXIChange, brand, team }) => {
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
                  team={team}
                  released={p.dropped}
                  onRelease={onReleaseToggle ? onReleaseToggle : undefined}
                />
              ))}
            </div>
          </div>
        );
      })}

      {onProceed && (
        <div className="sticky-cta">
          <button
            className="btn btn-primary btn-full"
            style={{ height: 56, fontSize: 16 }}
            // The roster-validity gate only applies to the initial post-auction
            // confirm — a mid-season "My Squad" revisit (proceedLabel set) is
            // just navigating back, on a squad that was already validated.
            disabled={!proceedLabel && (kept.length < 11 || kept.length > 25 || osCount > 8)}
            onClick={onProceed}
          >
            {proceedLabel || <>Confirm Roster &amp; Generate Season Schedule</>}
          </button>
        </div>
      )}
    </div>
  );
};