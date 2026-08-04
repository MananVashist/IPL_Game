// src/PlayoffComponents.jsx
// Playoff bracket, trophy screen, season transition overlay, elimination popup.

import React, { useState, useEffect, useRef } from 'react';
import { TEAM_META } from './Data';

const cr = n => `₹${Number(n || 0).toFixed(2)}Cr`;

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function TeamPill({ team, size = 28, highlight = false }) {
  if (!team) return <div style={{ width: size * 3, height: size, borderRadius: 6, background: 'var(--surface2)', border: '1px dashed var(--border)' }} />;
  const color = TEAM_META[team]?.color || 'var(--brand)';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 8, background: highlight ? `color-mix(in srgb, ${color} 18%, var(--surface))` : 'var(--surface2)', border: `1px solid ${highlight ? color : 'var(--border2)'}`, transition: 'all 0.2s' }}>
      <img src={TEAM_META[team]?.logo} alt={team} style={{ width: size, height: size, objectFit: 'contain', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))' }} onError={e => { e.target.style.display = 'none'; }} />
      <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: size * 0.75, fontWeight: 900, color: highlight ? color : 'var(--text)', textTransform: 'uppercase', letterSpacing: 1 }}>{team}</span>
    </div>
  );
}

// ─── PLAYOFF BRACKET UI ───────────────────────────────────────────────────────

export const PlayoffBracketUI = ({
  playoffData, myTeam, standings, onSimulateAll, onSimulateNext,
}) => {
  const { q1, elim, q2, final, champion } = playoffData;
  const myColor = myTeam ? (TEAM_META[myTeam]?.color || 'var(--brand)') : 'var(--brand)';

  const MatchCard = ({ label, match, roundKey }) => {
    if (!match) return null;
    const { home, away, result } = match;
    const hasResult = !!result;
    const winner = result?.winner;
    return (
      <div className="card" style={{ margin: 0, padding: 0, overflow: 'hidden', minWidth: 260 }}>
        <div style={{ padding: '8px 14px', background: 'var(--surface2)', borderBottom: '1px solid var(--border2)', fontSize: 10, fontWeight: 800, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: 2 }}>{label}</div>
        <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Home team */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <TeamPill team={home} highlight={winner === home} />
            {hasResult && winner === home && <span style={{ fontSize: 11, fontWeight: 800, color: TEAM_META[home]?.color || 'var(--brand)' }}>✓ WINS</span>}
          </div>
          <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--text3)', fontWeight: 700 }}>VS</div>
          {/* Away team */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <TeamPill team={away} highlight={winner === away} />
            {hasResult && winner === away && <span style={{ fontSize: 11, fontWeight: 800, color: TEAM_META[away]?.color || 'var(--brand)' }}>✓ WINS</span>}
          </div>
          {/* Score display */}
          {hasResult && result.scoreDisplay && (
            <div style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center', marginTop: 2 }}>{result.scoreDisplay}</div>
          )}
          {/* Pending */}
          {!hasResult && home && away && (
            <div style={{ fontSize: 11, color: 'var(--amber)', fontWeight: 700, textAlign: 'center' }}>⏳ Pending</div>
          )}
          {/* Waiting for teams */}
          {!hasResult && (!home || !away) && (
            <div style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center' }}>Waiting for results…</div>
          )}
        </div>
      </div>
    );
  };

  // Determine next pending match
  const nextPending = !q1?.result ? 'Q1' : !elim?.result ? 'ELIM' : !q2?.result ? 'Q2' : !final?.result ? 'FINAL' : null;

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <div className="display" style={{ fontSize: 40, fontWeight: 900, color: 'var(--gold)' }}>🏆 PLAYOFFS</div>
          <div style={{ fontSize: 13, color: 'var(--text3)', marginTop: 2 }}>Top 4 battle for the IPL title</div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {!champion && nextPending && (
            <button className="btn btn-primary" style={{ height: 46 }} onClick={onSimulateNext}>
              ▶ SIM {nextPending}
            </button>
          )}
          {!champion && (
            <button className="btn btn-secondary" style={{ height: 46 }} onClick={onSimulateAll}>
              ⏭ SIM TO FINAL
            </button>
          )}
        </div>
      </div>

      {/* Bracket grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {/* Left column: Q1 + Q2 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <MatchCard label="Qualifier 1 — 1st vs 2nd" match={q1} roundKey="q1" />
          <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 2 }}>Q1 loser vs Eliminator winner ↓</div>
          <MatchCard label="Qualifier 2" match={q2} roundKey="q2" />
        </div>

        {/* Right column: Eliminator + Final */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <MatchCard label="Eliminator — 3rd vs 4th" match={elim} roundKey="elim" />
          <div style={{ fontSize: 10, color: 'var(--gold)', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 2 }}>★ FINAL ★</div>
          <MatchCard label="IPL Final" match={final} roundKey="final" />
        </div>
      </div>

      {/* Champion banner */}
      {champion && (
        <div className="card" style={{ margin: 0, textAlign: 'center', padding: '32px 24px', background: `linear-gradient(135deg, ${TEAM_META[champion]?.color || 'var(--gold)'}18 0%, transparent 70%)`, borderColor: TEAM_META[champion]?.color || 'var(--gold)' }}>
          <div style={{ fontSize: 48 }}>🏆</div>
          <div className="display" style={{ fontSize: 16, color: 'var(--gold)', letterSpacing: 4, marginTop: 8 }}>IPL CHAMPIONS</div>
          <div className="display" style={{ fontSize: 52, fontWeight: 900, color: TEAM_META[champion]?.color || 'var(--gold)', lineHeight: 1, marginTop: 4 }}>{TEAM_META[champion]?.name || champion}</div>
          <img src={TEAM_META[champion]?.logo} alt={champion} style={{ width: 100, height: 100, objectFit: 'contain', margin: '16px auto 0', display: 'block', filter: 'drop-shadow(0 8px 24px rgba(0,0,0,0.6))' }} onError={e => { e.target.style.display = 'none'; }} />
        </div>
      )}

      {/* My team status */}
      {myTeam && (
        <div style={{ padding: '12px 16px', borderRadius: 10, background: 'var(--surface2)', border: `1px solid ${myColor}40`, fontSize: 13, color: myColor, fontWeight: 700 }}>
          {champion === myTeam ? '🏆 You won the IPL!' :
            [q1, elim, q2, final].some(m => m?.result?.loser === myTeam && m?.roundKey !== 'q1' && m?.roundKey !== 'q2') ? `💔 ${myTeam} were eliminated.` :
            !champion ? `⏳ ${myTeam}'s playoff journey continues…` :
            `${myTeam} — season over.`}
        </div>
      )}
    </div>
  );
};

// ─── TROPHY / SEASON SUMMARY SCREEN ──────────────────────────────────────────

export const TrophyScreen = ({
  champion, myTeam, seasonYear, standings, seasonInsights,
  matchResults, onNextSeason,
}) => {
  const myColor  = myTeam ? (TEAM_META[myTeam]?.color || 'var(--brand)') : 'var(--brand)';
  const won      = champion === myTeam;
  const finalPos = [...(standings || [])].sort((a, b) => b.pts - a.pts || (b.nrr || 0) - (a.nrr || 0)).findIndex(r => r.team === myTeam) + 1;
  const myRecord = standings?.find(r => r.team === myTeam);
  const totalWins = matchResults?.filter(r => r === 'won').length || 0;
  const totalLoss = matchResults?.filter(r => r === 'lost').length || 0;

  // Aggregate insights across the season
  const allInsights = (seasonInsights || []).flat();
  const warnings  = allInsights.filter(i => i.type === 'warning');
  const positives = allInsights.filter(i => i.type === 'positive');

  // Deduplicate similar insights by prefix
  const dedup = (arr) => {
    const seen = new Set();
    return arr.filter(i => {
      const key = i.text.slice(0, 40);
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
  };
  const topWarnings  = dedup(warnings).slice(0, 3);
  const topPositives = dedup(positives).slice(0, 3);

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Champion hero */}
      <div className="card" style={{ margin: 0, textAlign: 'center', padding: '36px 24px', background: won ? `linear-gradient(135deg, ${myColor}18 0%, transparent 60%)` : 'linear-gradient(135deg, rgba(251,191,36,0.06) 0%, transparent 60%)', borderColor: won ? myColor : 'var(--gold)' }}>
        <div style={{ fontSize: 56 }}>{won ? '🏆' : finalPos <= 4 ? '🥈' : '💔'}</div>
        <div className="display" style={{ fontSize: 44, fontWeight: 900, color: won ? myColor : 'var(--gold)', lineHeight: 1, marginTop: 8 }}>
          {won ? 'IPL CHAMPIONS!' : `${finalPos <= 4 ? 'Playoff Exit' : 'League Stage Exit'}`}
        </div>
        <div style={{ fontSize: 14, color: 'var(--text2)', marginTop: 8 }}>{myTeam} · IPL {seasonYear}</div>

        {/* Champion info */}
        {champion && champion !== myTeam && (
          <div style={{ marginTop: 20, padding: '12px 20px', background: `color-mix(in srgb, ${TEAM_META[champion]?.color || 'var(--gold)'} 10%, var(--surface2))`, borderRadius: 10, display: 'inline-flex', alignItems: 'center', gap: 12 }}>
            <img src={TEAM_META[champion]?.logo} alt={champion} style={{ width: 36, height: 36, objectFit: 'contain' }} onError={e => { e.target.style.display = 'none'; }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: TEAM_META[champion]?.color || 'var(--gold)' }}>{TEAM_META[champion]?.name || champion} won the IPL {seasonYear}</span>
          </div>
        )}

        {/* Season record */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 32, marginTop: 24, flexWrap: 'wrap' }}>
          {[
            { label: 'Pos', value: `#${finalPos}` },
            { label: 'Wins', value: totalWins },
            { label: 'Losses', value: totalLoss },
            { label: 'Pts', value: myRecord?.pts ?? 0 },
          ].map(({ label, value }) => (
            <div key={label} style={{ textAlign: 'center' }}>
              <div className="label" style={{ fontSize: 9, marginBottom: 4 }}>{label}</div>
              <div className="mono display" style={{ fontSize: 32, fontWeight: 900, color: 'var(--text)', lineHeight: 1 }}>{value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Season analysis */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

        {/* What went wrong */}
        {topWarnings.length > 0 && (
          <div className="card" style={{ margin: 0, background: 'rgba(248,113,113,0.04)', borderColor: 'rgba(248,113,113,0.2)' }}>
            <div className="label" style={{ color: 'var(--red)', marginBottom: 14 }}>⚠ Areas to Fix</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {topWarnings.map((ins, i) => (
                <div key={i} style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.6, paddingLeft: 10, borderLeft: '2px solid var(--red)' }}>
                  {ins.text}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* What went well */}
        {topPositives.length > 0 && (
          <div className="card" style={{ margin: 0, background: 'rgba(74,222,128,0.04)', borderColor: 'rgba(74,222,128,0.2)' }}>
            <div className="label" style={{ color: 'var(--brand)', marginBottom: 14 }}>✦ What Worked</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {topPositives.map((ins, i) => (
                <div key={i} style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.6, paddingLeft: 10, borderLeft: '2px solid var(--brand)' }}>
                  {ins.text}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Final standings */}
      <div className="card" style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '12px 16px', background: 'var(--surface2)', borderBottom: '1px solid var(--border)', fontSize: 12, fontWeight: 800, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: 2 }}>Final Standings</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ background: 'var(--surface2)' }}>
              {['#', 'Team', 'P', 'W', 'L', 'NRR', 'Pts'].map(h => (
                <th key={h} style={{ padding: '8px 12px', textAlign: h === 'Team' ? 'left' : 'center', color: 'var(--text3)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...(standings || [])].sort((a, b) => b.pts - a.pts || (b.nrr || 0) - (a.nrr || 0)).map((row, i) => {
              const tColor = TEAM_META[row.team]?.color || 'var(--text)';
              const isMe   = row.team === myTeam;
              const isQ    = i < 4;
              return (
                <tr key={row.team} style={{ background: isMe ? `${myColor}10` : 'transparent', borderBottom: '1px solid var(--border2)' }}>
                  <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                    <span className="mono" style={{ color: isQ ? 'var(--gold)' : 'var(--text3)', fontWeight: isQ ? 800 : 400 }}>{i + 1}</span>
                  </td>
                  <td style={{ padding: '10px 12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <img src={TEAM_META[row.team]?.logo} alt={row.team} style={{ width: 22, height: 22, objectFit: 'contain' }} onError={e => { e.target.style.display = 'none'; }} />
                      <span className="display" style={{ fontSize: 18, color: isMe ? myColor : tColor, fontWeight: isMe ? 900 : 700 }}>{row.team}</span>
                      {isQ && <span style={{ fontSize: 8, background: 'rgba(251,191,36,0.15)', color: 'var(--gold)', padding: '1px 4px', borderRadius: 3, fontWeight: 800 }}>Q</span>}
                      {row.team === champion && <span style={{ fontSize: 8, background: 'rgba(251,191,36,0.3)', color: 'var(--gold)', padding: '1px 4px', borderRadius: 3, fontWeight: 800 }}>🏆</span>}
                    </div>
                  </td>
                  <td className="mono" style={{ padding: '10px 12px', textAlign: 'center' }}>{row.played}</td>
                  <td className="mono" style={{ padding: '10px 12px', textAlign: 'center', color: 'var(--brand)' }}>{row.won}</td>
                  <td className="mono" style={{ padding: '10px 12px', textAlign: 'center', color: 'var(--red)' }}>{row.lost}</td>
                  <td className="mono" style={{ padding: '10px 12px', textAlign: 'center', fontSize: 11, color: (row.nrr || 0) >= 0 ? 'var(--brand)' : 'var(--red)' }}>{(row.nrr || 0) >= 0 ? '+' : ''}{(row.nrr || 0).toFixed(3)}</td>
                  <td className="mono" style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 900, color: 'var(--gold)', fontSize: 16 }}>{row.pts}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <button className="btn btn-primary btn-full" style={{ height: 60, fontSize: 16, backgroundColor: 'var(--gold)', color: '#000' }} onClick={onNextSeason}>
        🚀 START IPL {seasonYear + 1} →
      </button>
    </div>
  );
};

// ─── SEASON TRANSITION OVERLAY ────────────────────────────────────────────────

export const SeasonTransitionOverlay = ({ year, winnerTeam, onComplete }) => {
  const [phase, setPhase] = useState('in'); // 'in' → 'hold' → 'out'
  const winColor = winnerTeam ? (TEAM_META[winnerTeam]?.color || '#fbbf24') : '#fbbf24';

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('hold'), 400);
    const t2 = setTimeout(() => setPhase('out'), 2600);
    const t3 = setTimeout(() => onComplete?.(), 3200);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);

  const opacity = phase === 'in' ? 0 : phase === 'hold' ? 1 : 0;
  const scale   = phase === 'in' ? 0.88 : phase === 'hold' ? 1 : 1.06;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: `radial-gradient(ellipse at center, ${winColor}1f 0%, var(--bg) 65%)`,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      transition: 'opacity 0.5s ease',
      opacity,
    }}>
      <div style={{ transform: `scale(${scale})`, transition: 'transform 0.5s ease', textAlign: 'center' }}>
        <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 'clamp(72px, 18vw, 160px)', fontWeight: 900, color: '#fff', letterSpacing: 6, lineHeight: 0.9, textTransform: 'uppercase', textShadow: `0 0 80px ${winColor}88, 0 4px 48px rgba(0,0,0,0.9)` }}>
          IPL
        </div>
        <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: 'clamp(60px, 15vw, 130px)', fontWeight: 900, color: winColor, letterSpacing: 4, lineHeight: 0.9, textTransform: 'uppercase', textShadow: `0 0 60px ${winColor}66` }}>
          {year}
        </div>
        {winnerTeam && (
          <div style={{ marginTop: 24, display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'center' }}>
            <img src={TEAM_META[winnerTeam]?.logo} alt={winnerTeam} style={{ width: 52, height: 52, objectFit: 'contain', filter: 'drop-shadow(0 4px 16px rgba(0,0,0,0.7))' }} onError={e => { e.target.style.display = 'none'; }} />
            <span style={{ fontSize: 18, color: winColor, fontWeight: 700 }}>{TEAM_META[winnerTeam]?.name} Champions</span>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── ELIMINATION POPUP ────────────────────────────────────────────────────────

export const EliminationPopup = ({ team, seasonYear, round, onContinue }) => {
  if (!team) return null;
  const color = TEAM_META[team]?.color || 'var(--red)';
  const roundLabels = { q1: 'Qualifier 1', elim: 'Eliminator', q2: 'Qualifier 2', final: 'the Final' };
  const label = roundLabels[round] || round;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.82)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9998 }}>
      <div className="card" style={{ maxWidth: 420, width: '90vw', textAlign: 'center', padding: '40px 32px', margin: 0, background: `linear-gradient(135deg, ${color}10 0%, var(--surface) 60%)`, borderColor: `${color}50` }}>
        <div style={{ fontSize: 52, marginBottom: 12 }}>💔</div>
        <div className="display" style={{ fontSize: 28, fontWeight: 900, color, marginBottom: 6 }}>ELIMINATED</div>
        <div style={{ fontSize: 15, color: 'var(--text2)', marginBottom: 4 }}>
          <strong style={{ color }}>{TEAM_META[team]?.name || team}</strong> have been knocked out in {label}.
        </div>
        <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 28 }}>
          The IPL {seasonYear} dream is over. Time to rebuild for {seasonYear + 1}.
        </div>
        <img src={TEAM_META[team]?.logo} alt={team} style={{ width: 72, height: 72, objectFit: 'contain', opacity: 0.5, margin: '0 auto 24px', display: 'block' }} onError={e => { e.target.style.display = 'none'; }} />
        <button className="btn btn-primary btn-full" style={{ height: 52, fontSize: 15, backgroundColor: color, color: '#000' }} onClick={onContinue}>
          CONTINUE TO IPL {seasonYear + 1} →
        </button>
      </div>
    </div>
  );
};