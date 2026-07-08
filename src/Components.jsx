// src/Components.jsx
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { TEAM_META, AUCTION_SETS, getSquadWeaknesses } from './Data';

const getLocalImage = (name) => `/players/${name?.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'default'}.png`;
const handleImageError = (e) => { e.target.style.display = 'none'; if (e.target.nextSibling) e.target.nextSibling.style.display = 'flex'; };
const cr = n => `₹${Number(n || 0).toFixed(2)}Cr`;

function MicroBar({ label, value, max = 100, color }) {
  const pct = Math.min(100, Math.max(0, ((value ?? 0) / max) * 100));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3 }}>
      <span style={{ fontSize: 9, fontWeight: 800, color: 'var(--text3)', textTransform: 'uppercase', width: 26, flexShrink: 0 }}>{label}</span>
      <div style={{ flex: 1, height: 4, background: 'rgba(255,255,255,0.08)', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 2, transition: 'width 0.4s ease' }} />
      </div>
      <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text3)', width: 22, textAlign: 'right' }}>{Math.round(value ?? 0)}</span>
    </div>
  );
}

export const TopBar = ({ phase, myTeam, onBack, instruction }) => (
  <div className="topbar">
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      {(phase === "preauction" || phase === "franchise" || phase === "tactics") && (
        <button onClick={onBack} style={{ background: "transparent", border: "1px solid var(--border)", color: "#fff", width: 36, height: 36, borderRadius: "50%", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>←</button>
      )}
      {myTeam && <img src={TEAM_META[myTeam]?.logo} style={{ width: 32, height: 32, objectFit: "contain" }} alt="" />}
      <div>
        <div className="display" style={{ fontSize: 20, lineHeight: 1 }}>{myTeam ? TEAM_META[myTeam].name : "IPL SIMULATOR"}</div>
        <div style={{ fontSize: 11, color: "var(--brand)", textTransform: "uppercase", fontWeight: 700, letterSpacing: 1 }}>{phase} MODE</div>
      </div>
    </div>
    {instruction && <div style={{ fontSize: 12, color: "var(--text2)", display: "none", "@media(min-width: 768px)": { display: "block" } }}>{instruction}</div>}
  </div>
);

export function TLogo({ team, size = 32 }) {
  if (!TEAM_META[team]) return null;
  return <img src={TEAM_META[team].logo} alt={team} style={{ width: size, height: size, objectFit: "contain", filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.5))" }} />;
}

export function TraitBadges({ traits }) {
  if (!traits?.length) return null;
  return (
    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "8px", justifyContent: "center" }}>
      {traits.map(t => {
        const p = t.split('_'); const lvl = p.pop(); const name = p.join(' ').replace('SPECIALIST', 'SPEC').replace('VULNERABLE', 'VULN');
        const isBad = t.includes("VULNERABLE") || t.includes("EXPENSIVE");
        const isElite = parseInt(lvl, 10) >= 4;
        const color = isBad ? "var(--red)" : isElite ? "var(--gold)" : "var(--text2)";
        return (
          <span key={t} style={{ fontSize: "10px", fontWeight: "800", padding: "4px 8px", borderRadius: "6px", background: `color-mix(in srgb, ${color} 15%, transparent)`, color, border: `1px solid ${color}40`, textTransform: "uppercase" }}>
            {name} <span style={{ opacity: 0.6 }}>L{lvl}</span>
          </span>
        );
      })}
    </div>
  );
}

// ─── DESKTOP EXPANSIVE AUCTION ROOM ──────────────────────────────────────────
export const AuctionUI = ({ pool, currentBid, bidLeader, myTeam, purseRegistry, allSquads, auctionPhase, auctionLog, lastBidTimestamp, onUserBid, onSkipSet, onJumpToPlayer }) => {
  const lot = pool[0];

  // Fix flickering stats: derive deterministic pseudo-random values based on player ID
  const statsDeck = useMemo(() => {
    if (!lot) return null;
    let seed = 0; for (let i = 0; i < lot.name.length; i++) seed += lot.name.charCodeAt(i);
    const m = Math.floor((seed % 14)) + 1;
    const v = lot.role === 'BOWL' ? Math.floor((seed % 20)) + 5 : Math.floor((seed % 400)) + 100;
    const e = lot.role === 'BOWL' ? (7 + (seed % 30) / 10).toFixed(2) : (130 + (seed % 40)).toFixed(1);
    return { m, v, e };
  }, [lot?.id]);

  if (!lot) return <div className="card text-center display" style={{fontSize: 32, padding: 60, color: "var(--brand)"}}>AUCTION COMPLETE</div>;

  const activeColor = bidLeader ? TEAM_META[bidLeader]?.color : "var(--border)";
  const isSold = auctionPhase === "sold";
  const hammerText = auctionPhase === "going_once" ? "GOING ONCE..." : auctionPhase === "going_twice" ? "GOING TWICE..." : auctionPhase === "sold" ? "SOLD!" : "";
  const nextBid = currentBid < lot.basePrice ? lot.basePrice : currentBid + (currentBid < 1?0.05:currentBid<2?0.1:currentBid<5?0.25:currentBid<10?0.5:1.0);
  const isHot = (Date.now() - lastBidTimestamp) < 2000;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 24, alignItems: "start" }}>
      
      {/* LEFT COL: Stats & Purse Matrix */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
         <div className="card" style={{ padding: 0, overflow: "hidden" }}>
           <div style={{ background: "var(--surface2)", padding: 12, fontWeight: 800, textAlign: "center", borderBottom: "1px solid var(--border)" }}>FRANCHISE BUDGETS</div>
           <div style={{ maxHeight: "300px", overflowY: "auto", padding: 12 }}>
             {Object.keys(TEAM_META).map(t => (
               <div key={t} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--border2)" }}>
                 <div style={{ display: "flex", alignItems: "center", gap: 8 }}><TLogo team={t} size={20} /> <span style={{fontWeight: 700, color: t===myTeam?"var(--brand)":"#fff"}}>{t}</span></div>
                 <span className="mono" style={{ fontWeight: 700 }}>{cr(purseRegistry[t])}</span>
               </div>
             ))}
           </div>
         </div>
         <div className="card text-center">
            <div className="label">Your Remaining Roster Slots</div>
            <div className="display" style={{fontSize: 32, color: "var(--brand)"}}>{25 - (allSquads[myTeam]||[]).length}</div>
            <div style={{color: "var(--text3)", fontSize: 12}}>Max 8 Overseas. You have {(allSquads[myTeam]||[]).filter(p=>p.overseas).length}.</div>
         </div>
      </div>

      {/* CENTER COL: The Massive Trading Card */}
      <div style={{ position: "relative", transform: isSold ? "scale(0.98)" : "scale(1)", transition: "all 0.3s ease", zIndex: 10 }}>
        <div style={{ background: "var(--surface)", borderRadius: 24, border: `2px solid ${activeColor}`, overflow: "hidden", boxShadow: `0 20px 50px ${activeColor}40` }}>
          
          <div style={{ height: 350, background: "linear-gradient(to top, rgba(10,12,16,1) 0%, transparent 100%)", position: "relative", display: "flex", justifyContent: "center", alignItems: "flex-end" }}>
            {bidLeader && <img src={TEAM_META[bidLeader]?.logo} style={{ position: "absolute", width: "250px", height: "250px", opacity: 0.15, top: 20, zIndex: 0, filter: "blur(4px)" }} alt="" />}
            
            <img src={getLocalImage(lot.name)} alt={lot.name} style={{ height: "115%", objectFit: "cover", zIndex: 1, filter: "drop-shadow(0 -10px 20px rgba(0,0,0,0.8))" }} onError={handleImageError} />
            <div className="initials-fallback" style={{ display: "none", width: 180, height: 180, borderRadius: "50%", background: `linear-gradient(45deg, ${activeColor}, var(--bg))`, alignItems: "center", justifyContent: "center", fontSize: 64, fontWeight: 900, color: "#fff", marginBottom: 40, boxShadow: "var(--shadow)" }}>
               {lot.name.split(" ").pop().slice(0, 2).toUpperCase()}
            </div>

            <div style={{ position: "absolute", top: 20, left: 20, zIndex: 2 }}><span className="badge badge-blue">{lot.setCategory}</span></div>
            <div style={{ position: "absolute", top: 20, right: 20, zIndex: 2 }}>{lot.overseas ? <span className="badge badge-amber">✈️ OS</span> : <span className="badge badge-green">🇮🇳 IND</span>}</div>
          </div>

          <div className={isHot ? "heat-high" : "heat-low"} style={{ margin: "-40px auto 0", width: "90%", background: "rgba(10,12,16,0.95)", border: `2px solid ${activeColor}`, borderRadius: 16, padding: "20px 16px", position: "relative", zIndex: 3, textAlign: "center" }}>
            <div className="label" style={{ color: "var(--text2)", marginBottom: 8 }}>{bidLeader ? "CURRENT BID" : "BASE PRICE"}</div>
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 16 }}>
              {bidLeader && <TLogo team={bidLeader} size={48} />}
              <div className="mono" style={{ fontSize: 52, fontWeight: 900, color: "#fff", lineHeight: 1 }}>{cr(currentBid || lot.basePrice)}</div>
            </div>
            {bidLeader && <div style={{ fontSize: 14, fontWeight: 800, color: activeColor, marginTop: 10, textTransform: "uppercase", letterSpacing: 2 }}>{TEAM_META[bidLeader]?.name}</div>}
          </div>

          <div style={{ padding: "24px", textAlign: "center" }}>
            <div className="display" style={{ fontSize: 42, lineHeight: 1 }}>{lot.name}</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text2)", letterSpacing: 2, marginTop: 8, textTransform: "uppercase" }}>{lot.role} • CLASS {lot.rating}</div>
            <TraitBadges traits={lot.traits} />
            
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginTop: 24, background: "var(--surface2)", borderRadius: 12, padding: 16 }}>
              <div><div className="label">IPL '26 M</div><div className="mono" style={{ fontSize: 24, fontWeight: 700 }}>{statsDeck.m}</div></div>
              <div style={{ borderLeft: "1px solid var(--border2)", borderRight: "1px solid var(--border2)" }}><div className="label">{lot.role === 'BOWL' ? 'WKTS' : 'RUNS'}</div><div className="mono" style={{ fontSize: 24, fontWeight: 700, color: "var(--gold)" }}>{statsDeck.v}</div></div>
              <div><div className="label">{lot.role === 'BOWL' ? 'ECON' : 'STR'}</div><div className="mono" style={{ fontSize: 24, fontWeight: 700 }}>{statsDeck.e}</div></div>
            </div>
          </div>
        </div>

        {/* The Hammer UI Overlay */}
        {hammerText && (
          <div className="display" style={{ position: "absolute", top: "40%", left: "50%", transform: "translate(-50%, -50%)", fontSize: 72, color: auctionPhase === "sold" ? "var(--red)" : "var(--gold)", textShadow: "0 10px 30px rgba(0,0,0,0.8)", zIndex: 20, whiteSpace: "nowrap", pointerEvents: "none" }}>
            {hammerText}
          </div>
        )}
      </div>

      {/* RIGHT COL: Bidding Console & Pool Queue */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="card" style={{ padding: 24, background: "rgba(10,12,16,0.9)", border: "1px solid var(--brand)" }}>
          <div className="display" style={{ fontSize: 24, color: "var(--brand)", marginBottom: 16 }}>COMMAND CONSOLE</div>
          <button className="btn btn-primary btn-full" style={{ height: 70, fontSize: 18 }} disabled={purseRegistry[myTeam] < nextBid || auctionPhase === "sold"} onClick={() => onUserBid(nextBid)}>
            RAISE PADDLE — {cr(nextBid)}
          </button>
          <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
             <button className="btn btn-danger" style={{ flex: 1 }} disabled={auctionPhase === "sold"} onClick={() => {}}>FOLD</button>
             <button className="btn btn-secondary" style={{ flex: 1 }} onClick={onSkipSet}>SKIP POOL</button>
          </div>
        </div>

        <div className="card" style={{ flex: 1, padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
           <div style={{ background: "var(--surface2)", padding: 16, fontWeight: 800, textTransform: "uppercase", letterSpacing: 1 }}>Up Next In Pool: {lot.setCategory}</div>
           <div style={{ overflowY: "auto", maxHeight: 400, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
             {pool.slice(1, 10).map((p, i) => (
               <div key={p.id} onClick={() => onJumpToPlayer(i+1)} style={{ padding: 12, background: "var(--surface2)", borderRadius: 8, display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", border: "1px solid transparent" }} onMouseEnter={e => e.currentTarget.style.borderColor = "var(--brand)"} onMouseLeave={e => e.currentTarget.style.borderColor = "transparent"}>
                 <div>
                   <div style={{ fontWeight: 700, fontSize: 14 }}>{p.name} {p.overseas && "✈️"}</div>
                   <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 4 }}>Class {p.rating} • {p.role}</div>
                 </div>
                 <div className="mono" style={{ fontWeight: 700, color: "var(--text2)" }}>{cr(p.basePrice)}</div>
               </div>
             ))}
           </div>
        </div>
      </div>

    </div>
  );
};

// ─── SQUAD DASHBOARD (CATEGORIZED GRID) ──────────────────────────────────────
export const SquadDashboard = ({ squad, purse, onReleaseToggle, onProceed, showWeaknesses }) => {
  const kept = squad.filter(p => !p.dropped);
  const osCount = kept.filter(p => p.overseas).length;
  const roles = [{ id: "BAT", title: "BATTERS", c: "var(--blue)" }, { id: "WK", title: "WICKET-KEEPERS", c: "var(--amber)" }, { id: "AR", title: "ALL-ROUNDERS", c: "var(--gold)" }, { id: "BOWL", title: "BOWLERS", c: "var(--red)" }];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
        <div className="card" style={{ textAlign: "center", margin: 0 }}><div className="label">Remaining Purse</div><div className="mono display" style={{ fontSize: 32, color: "var(--brand)" }}>{cr(purse)}</div></div>
        <div className="card" style={{ textAlign: "center", margin: 0 }}><div className="label">Squad Status</div><div className="mono display" style={{ fontSize: 32 }}>{kept.length}/25</div><div style={{color: osCount>8?"var(--red)":"var(--text3)", fontSize:12, fontWeight:700}}>({osCount}/8 OVERSEAS)</div></div>
      </div>

      {showWeaknesses && getSquadWeaknesses(squad).length > 0 && (
        <div className="card" style={{ background: "var(--red-dim)", borderColor: "var(--red)" }}>
          <div className="label" style={{ color: "var(--red)", marginBottom: 12 }}>⚠️ Franchise Composition Warnings</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 8 }}>
             {getSquadWeaknesses(squad).map((w, i) => <div key={i} style={{ fontSize: 13, fontWeight: 600 }}>• {w}</div>)}
          </div>
        </div>
      )}

      {roles.map(r => {
        const pList = squad.filter(p => p.role === r.id);
        if (!pList.length) return null;
        return (
          <div key={r.id}>
            <div className="display" style={{ fontSize: 24, color: r.c, borderBottom: `2px solid ${r.c}40`, paddingBottom: 8, marginBottom: 16 }}>{r.title} <span style={{ color: "var(--text3)" }}>({pList.length})</span></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 16 }}>
              {pList.map(p => (
                <div key={p.id} className="card" style={{ padding: 12, textAlign: "center", opacity: p.dropped ? 0.5 : 1, margin: 0, position: "relative", border: p.dropped ? "1px solid var(--red)" : "1px solid var(--border)" }}>
                  {p.overseas && <div style={{ position: "absolute", top: 8, right: 8 }}>✈️</div>}
                  <div style={{ width: 70, height: 70, borderRadius: "50%", background: "var(--surface2)", margin: "0 auto 12px", overflow: "hidden", border: `2px solid ${r.c}80` }}>
                    <img src={getLocalImage(p.name)} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={handleImageError} />
                    <div className="initials-fallback" style={{ display: "none", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", fontSize: 24, fontWeight: 900, color: "var(--text3)" }}>{p.name.split(" ").pop().slice(0, 2).toUpperCase()}</div>
                  </div>
                  <div className="display" style={{ fontSize: 16, lineHeight: 1.1 }}>{p.name}</div>
                  <div className="mono" style={{ fontSize: 12, color: "var(--brand)", margin: "6px 0 6px", fontWeight: 700 }}>{cr(p.salary || p.basePrice)}</div>
                  <MicroBar label="FRM" value={p.form ?? 50} max={100} color="var(--brand)" />
                  <MicroBar label="FTG" value={p.fatigue ?? 0} max={100} color={(p.fatigue ?? 0) > 60 ? "var(--red)" : "var(--gold)"} />
                  <div style={{ marginBottom: 8 }} />
                  {onReleaseToggle && (
                    <button onClick={() => onReleaseToggle(p.id)} style={{ width: "100%", padding: 8, fontSize: 11, fontWeight: 800, borderRadius: 8, border: "none", cursor: "pointer", textTransform: "uppercase", background: p.dropped ? "var(--brand-dim)" : "var(--surface2)", color: p.dropped ? "var(--brand)" : "var(--text)" }}>
                      {p.dropped ? "Retain" : "Release"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {onProceed && <button className="btn btn-primary btn-full mt-16" style={{ height: 60, fontSize: 16 }} disabled={kept.length < 11 || kept.length > 25 || osCount > 8} onClick={onProceed}>Confirm Roster & Generate Season Schedule</button>}
    </div>
  );
};

export const MainMenu = ({ onStart }) => (
  <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "20px", textAlign: "center" }}>
    <img src="/TeamLogos/IPL.png" alt="IPL" style={{ width: 140, objectFit: "contain", marginBottom: 30, filter: "drop-shadow(0 10px 20px rgba(0,0,0,0.5))" }} onError={e => e.target.src = "https://upload.wikimedia.org/wikipedia/en/thumb/8/84/Indian_Premier_League_Official_Logo.svg/1024px-Indian_Premier_League_Official_Logo.svg.png"} />
    <div className="display" style={{ fontSize: 64, fontWeight: 900, color: "#fff", letterSpacing: 2, lineHeight: 1 }}>IPL SIMULATOR</div>
    <div style={{ fontSize: 16, color: "var(--brand)", fontWeight: 700, marginBottom: 50, letterSpacing: 4, textTransform: "uppercase" }}>Franchise Management Engine</div>
    <button className="btn btn-primary" style={{ padding: "20px 40px", fontSize: 18, borderRadius: 12 }} onClick={onStart}>COMMENCE 2027 CAMPAIGN</button>
  </div>
);

export const FranchiseSelector = ({ onSelect }) => (
  <div style={{ padding: "20px" }}>
    <div className="display" style={{ fontSize: 42, fontWeight: 900, textAlign: "center", marginBottom: 32 }}>SELECT FRANCHISE</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 20 }}>
      {Object.entries(TEAM_META).map(([code, meta]) => (
        <div key={code} onClick={() => onSelect(code)} className="card" style={{ cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 16, transition: "all 0.2s", margin: 0 }} onMouseEnter={e => Object.assign(e.currentTarget.style, { transform: "translateY(-5px)", borderColor: meta.color, boxShadow: `0 10px 30px ${meta.color}40` })} onMouseLeave={e => Object.assign(e.currentTarget.style, { transform: "none", borderColor: "var(--border)", boxShadow: "var(--shadow)" })}>
          <TLogo team={code} size={80} />
          <div className="display" style={{ fontWeight: 900, fontSize: 24, color: meta.color }}>{code}</div>
        </div>
      ))}
    </div>
  </div>
);

export const PointsTableUI = ({ standings, myTeam }) => {
  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      <table className="tbl">
        <thead><tr><th>Team</th><th className="text-center">P</th><th className="text-center">W</th><th className="text-center">NRR</th><th className="text-center" style={{color:"var(--gold)"}}>PTS</th></tr></thead>
        <tbody>
          {[...standings].sort((a, b) => b.pts - a.pts || (b.nrr || 0) - (a.nrr || 0)).map((row, i) => (
            <tr key={row.team} style={{ background: row.team === myTeam ? "var(--brand-dim)" : "transparent" }}>
              <td><div style={{ display: "flex", alignItems: "center", gap: 12, fontWeight: row.team === myTeam ? 800 : 600 }}><span className="mono" style={{ color: "var(--text3)" }}>{i + 1}</span><TLogo team={row.team} size={24} /><span className="display" style={{fontSize: 20, color: row.team === myTeam ? "var(--brand)" : "#fff"}}>{row.team}</span></div></td>
              <td className="mono text-center" style={{fontSize: 16}}>{row.played}</td>
              <td className="mono text-center text-green" style={{fontSize: 16}}>{row.won}</td>
              <td className="mono text-center" style={{ color: (row.nrr || 0) >= 0 ? "var(--green)" : "var(--red)", fontSize: 14 }}>{(row.nrr || 0) >= 0 ? "+" : ""}{(row.nrr || 0).toFixed(3)}</td>
              <td className="mono text-center" style={{ fontWeight: 900, color: "var(--gold)", fontSize: 18 }}>{row.pts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ─── MATCHDAY TACTICS UI ─────────────────────────────────────────────────────
export const MatchdayTacticsUI = ({ squad, tactics, opponent, venue, onTacticsChange, onConfirm }) => {
  const [selectedIds, setSelectedIds] = useState(() => tactics?.batXI?.length ? [...tactics.batXI] : []);
  const [captain, setCaptain]         = useState(tactics?.captain || null);
  const [targetBowler, setTargetBowler] = useState(tactics?.targetBowler || null);
  const [toss, setToss]               = useState(tactics?.toss || 'bat');
  const [gameplan, setGameplan]       = useState(tactics?.gameplan || 'balanced');
  const [ppStrategy, setPpStrategy]   = useState(tactics?.ppStrategy || 'build');

  const roleColors = { BAT: 'var(--blue)', WK: 'var(--amber)', AR: 'var(--gold)', BOWL: 'var(--red)' };
  const roleSections = [
    { id: 'BAT', label: 'Batters' }, { id: 'WK', label: 'Wicket-Keepers' },
    { id: 'AR', label: 'All-Rounders' }, { id: 'BOWL', label: 'Bowlers' },
  ];
  const GAMEPLANS = [
    { id: 'aggressive', label: 'Aggressive', icon: '⚔️', desc: 'Higher bat risk · elevated aggression' },
    { id: 'balanced',   label: 'Balanced',   icon: '⚖️', desc: 'Standard approach across all phases' },
    { id: 'defensive',  label: 'Defensive',  icon: '🛡️', desc: 'Rotate strike · tight bowling control' },
  ];
  const PP_OPTS = [
    { id: 'attack', label: 'Attack PP', desc: 'Push in powerplay' },
    { id: 'build',  label: 'Build PP',  desc: 'Rotate, take PP safe' },
  ];

  const togglePlayer = (id) => {
    setSelectedIds(prev => {
      if (prev.includes(id)) {
        if (captain === id) setCaptain(null);
        if (targetBowler === id) setTargetBowler(null);
        return prev.filter(x => x !== id);
      }
      return prev.length >= 11 ? prev : [...prev, id];
    });
  };

  const selectedPlayers = selectedIds.map(id => (squad || []).find(p => p.id === id)).filter(Boolean);
  const bowlersInXI     = selectedPlayers.filter(p => p.role === 'BOWL' || p.role === 'AR');
  const canConfirm      = selectedIds.length === 11;

  const handleConfirm = () => {
    const sortedBowl = [...selectedIds].sort((a, b) => {
      const ra = (squad || []).find(p => p.id === a)?.role;
      const rb = (squad || []).find(p => p.id === b)?.role;
      const w = r => r === 'BOWL' ? 0 : r === 'AR' ? 1 : 2;
      return w(ra) - w(rb);
    });
    const final = { batXI: selectedIds, bowlXI: sortedBowl, toss, captain, targetBowler, gameplan, ppStrategy };
    onTacticsChange?.(final);
    onConfirm?.(final);
  };

  const selectStyle = { width: '100%', padding: '8px 12px', borderRadius: 8, background: 'var(--surface2)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: 13, fontWeight: 700, outline: 'none' };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 24, alignItems: 'start' }}>
      {/* LEFT — squad picker */}
      <div className="card" style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px', background: 'var(--surface2)', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="display" style={{ fontSize: 22 }}>Select Playing XI</div>
          <div style={{ fontWeight: 700, fontSize: 13 }}>
            <span style={{ color: canConfirm ? 'var(--brand)' : 'var(--gold)' }}>{selectedIds.length}</span>
            <span style={{ color: 'var(--text3)' }}>/11</span>
          </div>
        </div>
        <div style={{ padding: 16, maxHeight: 520, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
          {roleSections.map(r => {
            const rPlayers = (squad || []).filter(p => p.role === r.id);
            if (!rPlayers.length) return null;
            return (
              <div key={r.id}>
                <div style={{ fontSize: 10, fontWeight: 800, color: roleColors[r.id], textTransform: 'uppercase', letterSpacing: 2, marginBottom: 8 }}>{r.label}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {rPlayers.map(p => {
                    const sel = selectedIds.includes(p.id);
                    const isCap = captain === p.id;
                    const isTgt = targetBowler === p.id;
                    const rc = roleColors[r.id];
                    return (
                      <div key={p.id} onClick={() => togglePlayer(p.id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 9, cursor: 'pointer', border: `1px solid ${sel ? rc : 'var(--border2)'}`, background: sel ? `color-mix(in srgb, ${rc} 10%, transparent)` : 'transparent', transition: 'all 0.12s' }}>
                        <div style={{ width: 18, height: 18, borderRadius: 4, border: `2px solid ${sel ? rc : 'var(--border)'}`, background: sel ? rc : 'transparent', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: '#000', fontWeight: 900 }}>{sel && '✓'}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
                            {p.name}
                            {p.overseas && <span style={{ fontSize: 9, background: 'rgba(251,191,36,0.2)', color: 'var(--gold)', padding: '1px 4px', borderRadius: 3, fontWeight: 800 }}>OS</span>}
                            {isCap && <span style={{ fontSize: 9, background: 'var(--gold)', color: '#000', padding: '1px 5px', borderRadius: 3, fontWeight: 800 }}>C</span>}
                            {isTgt && <span style={{ fontSize: 9, background: 'var(--red)', color: '#fff', padding: '1px 5px', borderRadius: 3, fontWeight: 800 }}>★</span>}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 1 }}>Class {p.rating} · {cr(p.salary)}</div>
                        </div>
                        <div className="mono" style={{ fontSize: 11, color: rc, fontWeight: 700 }}>R{p.rating}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT — tactical options */}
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

        {/* Captain */}
        <div className="card" style={{ margin: 0 }}>
          <div className="label" style={{ marginBottom: 8 }}>Nominate Captain</div>
          <select value={captain || ''} onChange={e => setCaptain(e.target.value || null)} disabled={!selectedIds.length} style={selectStyle}>
            <option value="">— No Captain —</option>
            {selectedPlayers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        {/* Target Bowler */}
        <div className="card" style={{ margin: 0 }}>
          <div className="label" style={{ marginBottom: 8 }}>Designated Target Bowler</div>
          <select value={targetBowler || ''} onChange={e => setTargetBowler(e.target.value || null)} disabled={!bowlersInXI.length} style={selectStyle}>
            <option value="">— None —</option>
            {bowlersInXI.map(p => <option key={p.id} value={p.id}>{p.name} (R{p.rating})</option>)}
          </select>
        </div>

        {/* Tactical Preset */}
        <div className="card" style={{ margin: 0 }}>
          <div className="label" style={{ marginBottom: 10 }}>Tactical Preset</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {GAMEPLANS.map(g => (
              <button key={g.id} onClick={() => setGameplan(g.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 8, border: `2px solid ${gameplan === g.id ? 'var(--brand)' : 'var(--border)'}`, background: gameplan === g.id ? 'var(--brand-dim)' : 'transparent', cursor: 'pointer', textAlign: 'left' }}>
                <span style={{ fontSize: 18 }}>{g.icon}</span>
                <div>
                  <div style={{ color: gameplan === g.id ? 'var(--brand)' : 'var(--text)', fontWeight: 800, fontSize: 12, textTransform: 'uppercase' }}>{g.label}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 1 }}>{g.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* PP Strategy */}
        <div className="card" style={{ margin: 0 }}>
          <div className="label" style={{ marginBottom: 8 }}>Powerplay Strategy</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {PP_OPTS.map(o => (
              <button key={o.id} onClick={() => setPpStrategy(o.id)} style={{ flex: 1, padding: '9px 8px', borderRadius: 8, border: `2px solid ${ppStrategy === o.id ? 'var(--gold)' : 'var(--border)'}`, background: ppStrategy === o.id ? 'rgba(251,191,36,0.08)' : 'transparent', cursor: 'pointer' }}>
                <div style={{ fontWeight: 800, fontSize: 11, color: ppStrategy === o.id ? 'var(--gold)' : 'var(--text2)', textTransform: 'uppercase' }}>{o.label}</div>
                <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 2 }}>{o.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <button className="btn btn-primary btn-full" style={{ height: 54, fontSize: 15 }} disabled={!canConfirm} onClick={handleConfirm}>
          {canConfirm ? 'CONFIRM & SIMULATE MATCH' : `Select ${11 - selectedIds.length} More Player${11 - selectedIds.length !== 1 ? 's' : ''}`}
        </button>
        {opponent && <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text3)' }}>vs <strong style={{ color: 'var(--text2)' }}>{opponent}</strong>{venue ? ` · ${venue.name}` : ''}</div>}
      </div>
    </div>
  );
};

// ─── BALL-BY-BALL VISUALIZER ──────────────────────────────────────────────────
export const BallByBallVisualizer = ({ innings, inningsNum, target, myTeam, opponent, onContinue }) => {
  const tickerRef = useRef(null);
  const pStats    = innings?.playerStats || innings?.pStats || [];
  const bStats    = innings?.bowlerStats || innings?.bStats || [];

  const commentary = useMemo(() => {
    const lines = [];
    const batters = [...pStats].sort((a, b) => b.runs - a.runs);
    const bowlers = [...bStats].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy);

    if (batters[0] && batters[1]) lines.push(`▶  Innings ${inningsNum} begins. ${batters[0].name} and ${batters[1].name} open the batting.`);
    if (inningsNum === 2 && target) lines.push(`🎯  Target: ${target} runs off 20 overs. Required run rate: ${(target / 20).toFixed(2)}.`);
    const earlyRuns = batters.slice(0, 2).reduce((s, p) => s + (p.runs || 0), 0);
    lines.push(`📊  End of Powerplay — early batters contributed roughly ${Math.min(earlyRuns, 70)} runs combined.`);
    batters.forEach(p => {
      if (p.runs >= 75) lines.push(`🌟  BRILLIANT KNOCK! ${p.name} — ${p.runs} (${p.balls}b, SR ${p.sr}). Dominant display.`);
      else if (p.runs >= 50) lines.push(`✊  FIFTY! ${p.name} brings up a well-timed half-century off ${p.balls} balls.`);
      if (p.sixes >= 3) lines.push(`💥  ${p.name} is launching! ${p.sixes} sixes so far this innings.`);
      if (p.dismissed && p.runs < 8) lines.push(`❌  Early blow — ${p.name} departs for just ${p.runs}.`);
    });
    bowlers.forEach(b => {
      if (b.wickets >= 3) lines.push(`🎯  ${b.name} is on fire! ${b.wickets}/${b.runs} off ${b.overs} overs. Economy: ${b.economy}.`);
      else if (b.wickets === 2) lines.push(`💫  Two wickets for ${b.name} — important breakthroughs (${b.economy} econ).`);
    });
    const total = innings?.runs || 0, wkts = innings?.wickets || 0, overs = innings?.overs || 20;
    if (target && total >= target) lines.push(`🏆  TARGET CHASED DOWN! ${total}/${wkts} in ${overs} overs. Magnificent!`);
    else if (inningsNum === 2) lines.push(`🏁  Innings closed. ${total}/${wkts} (${overs} ov). ${target ? `Fell ${target - total} short.` : ''}`);
    else lines.push(`🏁  Innings complete — ${total}/${wkts} (${overs} ov). Set target: ${total + 1} runs.`);
    return lines;
  }, [innings, inningsNum, target]);

  useEffect(() => { if (tickerRef.current) tickerRef.current.scrollTop = tickerRef.current.scrollHeight; }, [commentary]);

  const topBatter = [...pStats].sort((a, b) => b.runs - a.runs)[0];
  const topBowler = [...bStats].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0];
  const crr = innings?.ballsBowled > 0 ? ((innings.runs / innings.ballsBowled) * 6).toFixed(2) : '—';
  const rrr = (target && innings?.ballsBowled) ? (((target - innings.runs) / Math.max(1, 120 - innings.ballsBowled)) * 6).toFixed(2) : null;

  const ColHeader = ({ cols }) => (
    <tr style={{ background: 'var(--surface2)' }}>
      {cols.map(c => <th key={c.k} style={{ padding: '7px 10px', textAlign: c.r ? 'right' : 'left', color: 'var(--text3)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>{c.k}</th>)}
    </tr>
  );

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20, alignItems: 'start' }}>
      {/* LEFT — scoreboard + cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Live scoreboard */}
        <div className="card" style={{ margin: 0, padding: '20px 24px', background: 'linear-gradient(135deg, rgba(74,222,128,0.07) 0%, transparent 70%)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <div className="label" style={{ marginBottom: 4 }}>Innings {inningsNum} {target ? `· Chasing ${target}` : '· Batting First'}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
                <div className="mono display" style={{ fontSize: 60, fontWeight: 900, lineHeight: 1 }}>{innings?.runs || 0}<span style={{ fontSize: 32, color: 'var(--text3)' }}>/{innings?.wickets || 0}</span></div>
                <div>
                  <div className="mono" style={{ fontSize: 20, fontWeight: 700, color: 'var(--brand)' }}>{innings?.overs || 0} ov</div>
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
        </div>

        {/* Batting card */}
        <div className="card" style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
          <div style={{ background: 'var(--surface2)', padding: '9px 14px', fontWeight: 800, fontSize: 11, textTransform: 'uppercase', letterSpacing: 2, color: 'var(--text2)' }}>Batting Card</div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead><ColHeader cols={[{k:'Batter'},{k:'R',r:1},{k:'B',r:1},{k:'4s',r:1},{k:'6s',r:1},{k:'SR',r:1}]} /></thead>
              <tbody>
                {pStats.filter(p => p.balls > 0 || p.dismissed).map(p => (
                  <tr key={p.id} style={{ borderBottom: '1px solid var(--border2)' }}>
                    <td style={{ padding: '9px 10px', fontWeight: 600 }}>
                      <div style={{ fontSize: 13 }}>{p.name}{!p.dismissed ? <span style={{ color: 'var(--brand)' }}> *</span> : ''}</div>
                      <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 1 }}>{p.dismissed ? 'dismissed' : 'not out'}</div>
                    </td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', fontWeight: 900, fontSize: 15, color: p.runs >= 50 ? 'var(--gold)' : '#fff' }}>{p.runs}</td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', color: 'var(--text2)' }}>{p.balls}</td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', color: '#4fc3f7' }}>{p.fours}</td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', color: 'var(--gold)' }}>{p.sixes}</td>
                    <td className="mono" style={{ padding: '9px 10px', textAlign: 'right', fontSize: 12, color: p.sr > 150 ? 'var(--brand)' : p.sr > 120 ? 'var(--gold)' : 'var(--text3)' }}>{p.sr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bowling figures */}
        <div className="card" style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
          <div style={{ background: 'var(--surface2)', padding: '9px 14px', fontWeight: 800, fontSize: 11, textTransform: 'uppercase', letterSpacing: 2, color: 'var(--text2)' }}>Bowling Figures</div>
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
                    <td className="mono" style={{ padding: '9px 10px', textAlign: 'right', fontSize: 12, color: b.economy <= 7 ? 'var(--brand)' : b.economy <= 9.5 ? 'var(--gold)' : 'var(--red)' }}>{b.economy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* RIGHT — partnership + ticker */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {topBatter && (
          <div className="card" style={{ margin: 0 }}>
            <div className="label" style={{ marginBottom: 8 }}>Top Performance</div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>{topBatter.name}</div>
            <div className="mono display" style={{ fontSize: 48, fontWeight: 900, color: topBatter.runs >= 50 ? 'var(--gold)' : 'var(--brand)', lineHeight: 1 }}>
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

        {/* Auto-scrolling commentary ticker */}
        <div className="card" style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
          <div style={{ background: 'var(--surface2)', padding: '9px 14px', fontWeight: 800, fontSize: 11, textTransform: 'uppercase', letterSpacing: 2, color: 'var(--text2)' }}>Live Commentary</div>
          <div ref={tickerRef} style={{ maxHeight: 300, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {commentary.map((line, i) => {
              const isLatest = i === commentary.length - 1;
              return (
                <div key={i} style={{ fontSize: 12, lineHeight: 1.6, color: isLatest ? '#fff' : 'var(--text2)', padding: '7px 10px', background: isLatest ? 'var(--brand-dim)' : 'transparent', borderRadius: 6, borderLeft: `3px solid ${isLatest ? 'var(--brand)' : 'transparent'}` }}>
                  {line}
                </div>
              );
            })}
          </div>
        </div>

        <button className="btn btn-primary btn-full" style={{ height: 50, fontSize: 14 }} onClick={onContinue}>
          {inningsNum === 1 ? 'INNINGS BREAK →' : 'VIEW RESULT →'}
        </button>
      </div>
    </div>
  );
};

// ─── BETWEEN INNINGS SCREEN ───────────────────────────────────────────────────
export const BetweenInningsScreen = ({ pausedState, myTeam, onTimeout, onResume }) => {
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
          <button className="btn btn-secondary" style={{ height: 52, flex: 1 }} onClick={onTimeout}>⏱️ TAKE TIMEOUT</button>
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

      <button className="btn btn-primary btn-full" style={{ height: 58, fontSize: 16 }} onClick={onContinue}>
        BACK TO LEAGUE STANDINGS →
      </button>
    </div>
  );
};

// ─── TIMEOUT MODAL ────────────────────────────────────────────────────────────
export const TimeoutModal = ({ isOpen, onChoice }) => {
  if (!isOpen) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
      <div className="card" style={{ width: 400, maxWidth: '92vw', textAlign: 'center', padding: '32px 28px', margin: 0 }}>
        <div className="display" style={{ fontSize: 28, color: 'var(--gold)', marginBottom: 6 }}>TACTICAL TIMEOUT</div>
        <div style={{ color: 'var(--text2)', fontSize: 13, marginBottom: 24, lineHeight: 1.6 }}>
          You have <strong style={{ color: 'var(--gold)' }}>one timeout</strong> remaining. Choose a strategy adjustment for the remainder of the match.
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
          <button className="btn btn-danger" style={{ height: 52, fontSize: 14, justifyContent: 'flex-start', paddingLeft: 20 }} onClick={() => onChoice('attack')}>
            <span style={{ fontSize: 20, marginRight: 8 }}>⚔️</span>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontWeight: 900 }}>ATTACK</div>
              <div style={{ fontSize: 11, color: 'var(--text2)', fontWeight: 500, textTransform: 'none', letterSpacing: 0 }}>+25% bat aggression · +15% risk for overs 10–13</div>
            </div>
          </button>
          <button className="btn btn-secondary" style={{ height: 52, fontSize: 14, justifyContent: 'flex-start', paddingLeft: 20 }} onClick={() => onChoice('defend')}>
            <span style={{ fontSize: 20, marginRight: 8 }}>🛡️</span>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontWeight: 900 }}>DEFEND</div>
              <div style={{ fontSize: 11, color: 'var(--text2)', fontWeight: 500, textTransform: 'none', letterSpacing: 0 }}>+20% bowl control · −15% bat risk for overs 10–13</div>
            </div>
          </button>
        </div>
        <button onClick={() => onChoice(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: 12, textDecoration: 'underline' }}>
          Cancel — use timeout later
        </button>
      </div>
    </div>
  );
};