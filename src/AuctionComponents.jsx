// src/AuctionComponents.jsx
import React, { useMemo, useState } from 'react';
import { TEAM_META } from './Data';
// C9: set definitions live in EngineUtils (Data.js still exports a stale
// AUCTION_SETS, but Data.js is pipeline-generated and must not be hand-edited).
import { compareBySet, setDisplayName } from './EngineUtils';
import { TLogo, TraitBadges, PlayerImg, MetricBadges } from './SharedComponents';

const cr = n => `₹${Number(n || 0).toFixed(2)}Cr`;

function getBidIncrement(current) {
  if (current < 5.0)  return 0.25;
  if (current < 10.0) return 0.50;
  return 1.00;
}

const ROLE_COLOR = { BAT: "#4CAF50", BOWL: "#F44336", AR: "#FF9800", WK: "#9C27B0" };
const ROLE_LABEL = { BAT: "BAT", BOWL: "BOWL", AR: "AR", WK: "WK" };

// ─── AUCTION BADGES ────────────────────────────────────────────────────────────
// B2: best-2 + worst-2 role-relevant metrics (green/red, "LABEL X/10"), shared
// with the squad screen via MetricBadges. Null-metrics players → "Limited data".
function AuctionBadges({ player }) {
  return <MetricBadges player={player} />;
}

// ─── SET POOL PANEL ────────────────────────────────────────────────────────────
function SetPoolPanel({ pool, currentIdx = 0 }) {
  // Group remaining pool by setCategory
  const bySet = useMemo(() => {
    const map = {};
    pool.forEach((p, i) => {
      const key = p.setCategory || "OTHER";
      if (!map[key]) map[key] = [];
      map[key].push({ ...p, _poolIdx: i });
    });
    return map;
  }, [pool]);

  // Order the headers the same way the pool itself is ordered, so round-2 sets
  // (BA2, AL2 …) land after every round-1 set rather than falling off the end.
  const orderedSets = Object.keys(bySet).sort((a, b) =>
    compareBySet({ setCategory: a }, { setCategory: b }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      {orderedSets.map(setId => {
        const players = bySet[setId] || [];
        const setName = setDisplayName(setId);
        const isCurrentSet = players.some(p => p._poolIdx === 0);
        return (
          <div key={setId} style={{ borderBottom: "1px solid var(--border2)" }}>
            <div style={{
              padding: "7px 12px",
              fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em",
              color: isCurrentSet ? "var(--brand)" : "var(--text3)",
              background: isCurrentSet ? "var(--brand-dim)" : "transparent",
              display: "flex", justifyContent: "space-between", alignItems: "center",
            }}>
              <span>{setName}</span>
              <span style={{ fontWeight: 700, opacity: 0.7 }}>{players.length}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {players.map((p, i) => (
                <div key={p.id} style={{
                  display: "flex", alignItems: "center", gap: 8,
                  padding: "5px 12px",
                  background: p._poolIdx === 0 ? "rgba(74,222,128,0.08)" : "transparent",
                  borderLeft: p._poolIdx === 0 ? "3px solid var(--brand)" : "3px solid transparent",
                }}>
                  <PlayerImg player={p} style={{ width: 48, height: 48, borderRadius: 6, objectFit: "cover", objectPosition: "top center", flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: p._poolIdx === 0 ? "var(--brand)" : "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
                  </div>
                  <div style={{ fontSize: 11, color: ROLE_COLOR[p.role], fontWeight: 800, flexShrink: 0 }}>{ROLE_LABEL[p.role]}</div>
                  <div className="mono" style={{ fontSize: 11, color: "var(--text3)", flexShrink: 0 }}>{cr(p.basePrice)}</div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── MY SQUAD PANEL ────────────────────────────────────────────────────────────
function MySquadPanel({ squad, myTeam, allSquads }) {
  // Use allSquads[myTeam] as fallback in case mySquad prop is stale
  const effectiveSquad = (squad && squad.length > 0) ? squad : (allSquads?.[myTeam] || []);
  const roles = [
    { id: "BAT", label: "Batters" },
    { id: "WK",  label: "Keepers" },
    { id: "AR",  label: "All-Rounders" },
    { id: "BOWL",label: "Bowlers" },
  ];
  const osCount = effectiveSquad.filter(p => p.overseas).length;
  const color   = TEAM_META[myTeam]?.color || "var(--brand)";

  return (
    <div>
      <div style={{ padding: "8px 12px", background: "var(--surface2)", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border2)" }}>
        <span style={{ fontSize: 11, fontWeight: 800, color, textTransform: "uppercase" }}>{myTeam} Squad</span>
        <span style={{ fontSize: 10, color: "var(--text3)" }}>{effectiveSquad.length}/25 · {osCount}/8 OS</span>
      </div>
      {roles.map(r => {
        const rPlayers = effectiveSquad.filter(p => p.role === r.id);
        if (!rPlayers.length) return null;
        return (
          <div key={r.id}>
            <div style={{ padding: "4px 12px", fontSize: 9, fontWeight: 800, color: ROLE_COLOR[r.id], textTransform: "uppercase", letterSpacing: 1, background: "var(--surface2)" }}>{r.label} ({rPlayers.length})</div>
            {rPlayers.map(p => (
              <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 12px", borderBottom: "1px solid var(--border2)" }}>
                <PlayerImg player={p} style={{ width: 48, height: 48, borderRadius: 6, objectFit: "cover", objectPosition: "top center", flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
                </div>
                {p.overseas && <span style={{ fontSize: 8 }}>✈️</span>}
                <div className="mono" style={{ fontSize: 12, color: "var(--text3)", flexShrink: 0 }}>{cr(p.salary)}</div>
              </div>
            ))}
          </div>
        );
      })}
      {!effectiveSquad.length && (
        <div style={{ padding: "20px 12px", textAlign: "center", color: "var(--text3)", fontSize: 12 }}>No players signed yet</div>
      )}
    </div>
  );
}

// ─── MAIN AUCTION UI ────────────────────────────────────────────────────────────
export const AuctionUI = ({
  pool, currentBid, bidLeader, myTeam,
  purseRegistry, allSquads, auctionPhase,
  auctionLog, lastBidTimestamp,
  onUserBid, onPassPlayer, onSkipSet, onAutoPlay, mySquad,
}) => {
  const [rightTab, setRightTab] = useState("pool");
  // 6.2: do NOT auto-jump to the log on every bid — the live commentary strip is
  // the running feed; the user keeps whichever side tab they chose.
  const [customOpen, setCustomOpen] = useState(false);
  const [customVal, setCustomVal] = useState("");
  const lot = pool[0];

  // ── Auctioneer commentary ──────────────────────────────────────────────────
  const [commentaryLines, setCommentaryLines] = React.useState([]);
  const prevLotId = React.useRef(null);
  const prevBidTeam = React.useRef(null);
  const prevPhase = React.useRef(auctionPhase);

  React.useEffect(() => {
    if (!lot) return;
    // New player up — opening line
    if (lot.id !== prevLotId.current) {
      prevLotId.current = lot.id;
      prevBidTeam.current = null;
      const base = lot.basePrice || 2.0;
      setCommentaryLines([`🎙️ Up next — ${lot.name}. ${lot.role === 'BOWL' ? 'Bowler' : lot.role === 'WK' ? 'Wicket-keeper' : lot.role === 'AR' ? 'All-rounder' : 'Batter'}. I'm starting the bid at ${cr(base)}.`]);
    }
  }, [lot?.id]);

  React.useEffect(() => {
    if (!lot || !bidLeader) return;
    const prev = prevBidTeam.current;
    prevBidTeam.current = bidLeader;
    if (bidLeader === prev) return;
    const teamName = TEAM_META[bidLeader]?.name || bidLeader;
    const lines = [
      `${teamName} comes in at ${cr(currentBid)}!`,
      `${teamName} fires back with ${cr(currentBid)}!`,
      `${teamName} raises the paddle — ${cr(currentBid)}!`,
      `${teamName} is not backing down — ${cr(currentBid)}!`,
    ];
    setCommentaryLines(prev => [...prev, `🎙️ ${lines[Math.floor(Math.random() * lines.length)]}`]);
  }, [bidLeader, currentBid]);

  React.useEffect(() => {
    const prev = prevPhase.current;
    prevPhase.current = auctionPhase;
    if (!lot) return;
    if (auctionPhase === "going_once" && prev === "bidding") {
      const leader = bidLeader ? (TEAM_META[bidLeader]?.name || bidLeader) : "Nobody";
      setCommentaryLines(prev => [...prev, `🎙️ ${cr(currentBid)} to ${leader}. Do I see more? Going once…`]);
    }
    if (auctionPhase === "going_twice") {
      setCommentaryLines(prev => [...prev, `🎙️ Going twice…`]);
    }
    if (auctionPhase === "sold") {
      if (bidLeader) {
        setCommentaryLines(prev => [...prev, `🔨 SOLD! ${lot.name} goes to ${TEAM_META[bidLeader]?.name || bidLeader} for ${cr(currentBid)}!`]);
      } else {
        setCommentaryLines(prev => [...prev, `🔨 UNSOLD. ${lot.name} will go back into the pool.`]);
      }
    }
  }, [auctionPhase]);

  const statsDeck = useMemo(() => {
    if (!lot) return null;
    const real = {
      m: lot.ipl26Mat  || null,
      r: lot.ipl26Runs || null,
      w: lot.ipl26Wkts || null,
    };
    // Fallback seed-based if no real stats
    let seed = 0;
    for (let i = 0; i < lot.name.length; i++) seed += lot.name.charCodeAt(i);
    return {
      mat:  real.m  ?? (Math.floor(seed % 14) + 1),
      runs: real.r  ?? (lot.role === "BOWL" ? null : Math.floor(seed % 400) + 100),
      wkts: real.w  ?? (lot.role !== "BOWL" ? null : Math.floor(seed % 20) + 5),
      econ: lot.role === "BOWL" ? (7 + (seed % 30) / 10).toFixed(2) : null,
      sr:   lot.role !== "BOWL" ? (130 + (seed % 40)).toFixed(1) : null,
    };
  }, [lot?.id]);

  if (!lot) return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "60vh", gap: 16 }}>
      <div style={{ fontSize: 56 }}>🏆</div>
      <div className="display" style={{ fontSize: 40, color: "var(--brand)" }}>AUCTION COMPLETE</div>
      <div style={{ fontSize: 14, color: "var(--text3)" }}>All players have been auctioned. Proceed to your squad.</div>
    </div>
  );

  const activeColor  = bidLeader ? (TEAM_META[bidLeader]?.color || "var(--brand)") : "var(--border)";
  const iAmWinning   = bidLeader === myTeam;
  const myColor      = TEAM_META[myTeam]?.color || "var(--brand)";
  const isSold      = auctionPhase === "sold";
  const isHot       = (Date.now() - lastBidTimestamp) < 2000;
  const base        = lot.basePrice || 2.0;
  const nextBid     = (!currentBid || currentBid < base) ? base : currentBid + getBidIncrement(currentBid);
  const canBid      = (purseRegistry[myTeam] || 0) >= nextBid;
  const myPurse     = purseRegistry[myTeam] || 0;
  const setLabel    = setDisplayName(lot.setCategory).toUpperCase();
  // How many players are left in THIS set specifically (pool.length alone is
  // the whole remaining auction, which reads as "how much longer overall,"
  // not "where am I in the current set" — the more useful number here).
  const setRemaining = pool.filter(p => p.setCategory === lot.setCategory).length;

  const getHammerStyle = () => {
    if (auctionPhase === "going_once")  return { color: "#FFFFFF", background: "rgba(0,0,0,0.82)", border: "2px solid #FFFFFF" };
    if (auctionPhase === "going_twice") return { color: "#FFD700", background: "rgba(0,0,0,0.82)", border: "2px solid #FFD700" };
    return { color: "var(--red)", background: "rgba(0,0,0,0.82)" };
  };

  const CSS = `
    .auction-grid { display:grid; grid-template-columns:55% 45%; height:calc(100vh - 90px); overflow:hidden; }
    .auction-right { overflow-y:auto; border-left:1px solid var(--border); display:flex; flex-direction:column; }
    .rtab { padding:8px 14px; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:.06em; cursor:pointer; border:none; background:transparent; color:var(--text3); border-bottom:2px solid transparent; transition:all .15s; }
    .rtab.active { color:var(--brand); border-bottom-color:var(--brand); }
    @keyframes cardPulseOnce  { 0%,100%{border-color:var(--brand);box-shadow:0 0 0 rgba(34,224,163,0)}  50%{border-color:var(--brand);box-shadow:0 0 28px rgba(34,224,163,0.5)} }
    @keyframes cardPulseTwice { 0%,100%{border-color:#FFD700;box-shadow:0 0 0 rgba(255,215,0,0)} 50%{border-color:#FFD700;box-shadow:0 0 28px rgba(255,215,0,0.5)} }
    .card-pulse-once  { animation:cardPulseOnce  1.4s ease-in-out infinite; }
    .card-pulse-twice { animation:cardPulseTwice 1.0s ease-in-out infinite; }
    @media(max-width:768px){
      .auction-grid{ grid-template-columns:1fr; height:auto; }
      .auction-right{ max-height:50vh; border-left:none; border-top:1px solid var(--border); }
    }
  `;

  return (
    <>
      <style>{CSS}</style>
      <div className="auction-grid">

        {/* ── LEFT: Player Stage ── */}
        <div style={{ overflowY: "auto", padding: "16px 20px", position: "relative" }}>

          {/* Set label + pool progress — bigger and higher-contrast: which set
              is live, how many are left in it, and how much auction remains
              overall, all in one glance. */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, padding: "8px 14px", background: "var(--brand-dim)", borderRadius: 10, border: "1px solid var(--brand)" }}>
            <div style={{ fontSize: 15, fontWeight: 900, letterSpacing: "0.06em", color: "var(--brand)", textTransform: "uppercase" }}>
              {setLabel}
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: "var(--text)" }}>{setRemaining} left in this set</div>
              <div style={{ fontSize: 10, color: "var(--text3)" }}>{pool.length} left in the auction</div>
            </div>
          </div>

          {/* Auctioneer commentary strip */}
          <div style={{ marginBottom: 10, background: "rgba(0,0,0,0.35)", borderRadius: 10, padding: "10px 14px", border: "1px solid var(--border2)", minHeight: 44, maxHeight: 80, overflowY: "auto" }}>
            {commentaryLines.length === 0 ? (
              <div style={{ fontSize: 12, color: "var(--text3)" }}>🎙️ Waiting for the auction to begin…</div>
            ) : (
              <div style={{ fontSize: 12, color: "#e2e8f0", lineHeight: 1.6 }}>
                {commentaryLines[commentaryLines.length - 1]}
              </div>
            )}
          </div>

          {/* Compact player card — photo + bid side by side */}
          <div
            className={auctionPhase === "going_once" ? "card-pulse-once" : auctionPhase === "going_twice" ? "card-pulse-twice" : ""}
            style={{
              display: "grid", gridTemplateColumns: "200px 1fr", gap: 0,
              background: "var(--surface)",
              borderRadius: 16,
              border: `2px solid ${auctionPhase === "going_once" ? "var(--brand)" : auctionPhase === "going_twice" ? "#FFD700" : isHot ? myColor : "var(--border)"}`,
              overflow: "hidden",
              boxShadow: isHot && !["going_once","going_twice","sold"].includes(auctionPhase) ? `0 0 24px ${myColor}44` : "none",
              transition: "border-color 0.3s ease, box-shadow 0.3s ease",
              transform: isSold ? "scale(0.98)" : "scale(1)",
              position: "relative",
              height: 300,
            }}>
            {/* Photo column — fixed height */}
            <div style={{ position: "relative", height: 300, overflow: "hidden" }}>
              <PlayerImg
                player={lot}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "top center" }}
              />
              <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 60, background: "linear-gradient(transparent, rgba(0,0,0,0.7))" }} />
              {lot.overseas && (
                <div style={{ position: "absolute", top: 8, left: 8, fontSize: 10, background: "rgba(0,0,0,0.75)", borderRadius: 4, padding: "2px 6px" }}>✈️ OS</div>
              )}
            </div>

            {/* Info column — fixed height, scrollable if content overflows */}
            <div style={{ padding: "16px 16px 16px 16px", display: "flex", flexDirection: "column", gap: 8, height: 300, overflowY: "auto" }}>
              {/* Name + role */}
              <div>
                <div className="display" style={{ fontSize: 28, lineHeight: 1, fontWeight: 900 }}>{lot.name}</div>
                <div style={{ display: "flex", gap: 6, marginTop: 5, flexWrap: "wrap" }}>
                  {/* B1: role pill keeps its label but loses role colour (pool cards have no team yet; card border shows the highest-bidder hue). */}
                  <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 4, background: "var(--surface2)", color: "var(--text2)", border: "1px solid var(--border)", textTransform: "uppercase" }}>
                    {ROLE_LABEL[lot.role]}
                  </span>
                  {lot.team && (
                    <span style={{ fontSize: 10, color: TEAM_META[lot.team]?.color || "var(--text3)", fontWeight: 700 }}>
                      Last: {lot.team}
                    </span>
                  )}
                </div>
              </div>

              {/* Current bid display */}
              <div style={{ background: iAmWinning ? `${myColor}12` : "rgba(0,0,0,0.4)", borderRadius: 8, padding: "10px 12px", border: `2px solid ${iAmWinning ? myColor : (bidLeader ? activeColor : "var(--border)")}` }}>
                <div style={{ fontSize: 9, fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", marginBottom: 4 }}>
                  {iAmWinning ? "✅ YOU ARE WINNING" : bidLeader ? "🔥 LEADING BID" : "⚡ NO BIDS YET"}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <TLogo team={bidLeader || myTeam} size={48} />
                  <div>
                    <div className="mono" style={{ fontSize: 28, fontWeight: 900, color: bidLeader ? activeColor : "var(--text3)", lineHeight: 1 }}>
                      {currentBid > 0 ? cr(currentBid) : cr(base)}
                    </div>
                    <div style={{ fontSize: 10, fontWeight: 800, marginTop: 2, textTransform: "uppercase", letterSpacing: 1, color: bidLeader ? activeColor : "var(--text3)" }}>
                      {bidLeader ? (TEAM_META[bidLeader]?.name || bidLeader) : "Base price"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Stats row */}
              {statsDeck && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 3 }}>
                  {[
                    { label: "Mat",  value: statsDeck.mat },
                    { label: "Runs", value: statsDeck.runs  ?? "—" },
                    { label: "Wkts", value: statsDeck.wkts  ?? "—" },
                    { label: lot.role === "BOWL" ? "Econ" : "S/R", value: statsDeck.econ ?? statsDeck.sr ?? "—" },
                  ].map(({ label, value }) => (
                    <div key={label} style={{ background: "var(--surface2)", borderRadius: 5, padding: "5px 3px", textAlign: "center" }}>
                      <div style={{ fontSize: 7, color: "var(--text3)", fontWeight: 700, textTransform: "uppercase" }}>{label}</div>
                      <div className="mono" style={{ fontSize: 14, fontWeight: 800, marginTop: 1 }}>{value}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Strengths & weaknesses badges — centred when content is light */}
              {lot && (
                <div style={{ display: "flex", flexDirection: "column", alignItems: (lot.metrics?.auction_badges ? ((lot.metrics.auction_badges.strengths?.length || 0) + (lot.metrics.auction_badges.weaknesses?.length || 0)) : (lot.traits?.length || 0)) < 3 ? "center" : "flex-start" }}>
                  <div style={{ fontSize: 8, color: "var(--text3)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 3 }}>
                    {lot.metrics?.auction_badges ? "KEY ATTRIBUTES" : "PLAYER TRAITS"}
                  </div>
                  <AuctionBadges player={lot} />
                </div>
              )}

              {/* Base price */}
              <div style={{ fontSize: 10, color: "var(--text3)", marginTop: "auto" }}>
                Base: <span className="mono" style={{ color: "var(--text2)" }}>{cr(base)}</span>
              </div>
            </div>

            {/* SOLD / UNSOLD overlay */}
            {isSold && (
              <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.82)", borderRadius: 14, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 8 }}>
                <div className="display" style={{ fontSize: 64, fontWeight: 900, color: bidLeader ? "var(--brand)" : "var(--text3)", textShadow: bidLeader ? `0 0 40px ${myColor}88` : "none", letterSpacing: 4 }}>
                  {bidLeader ? "SOLD!" : "UNSOLD"}
                </div>
                {bidLeader && (
                  <div style={{ marginTop: 12, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                    <TLogo team={bidLeader} size={80} />
                    <div style={{ fontSize: 13, fontWeight: 800, color: TEAM_META[bidLeader]?.color || "var(--brand)", textTransform: "uppercase", letterSpacing: 2 }}>{TEAM_META[bidLeader]?.name || bidLeader}</div>
                    <div className="mono" style={{ fontSize: 22, fontWeight: 900, color: "#fff" }}>{cr(currentBid)}</div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── BID CONTROLS (6.1) — Bid · Pass · Skip Set · Skip Auction · Custom Bid ── */}
          <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <button
              className="btn btn-primary"
              style={{ height: 56, fontSize: 16, letterSpacing: "0.05em", opacity: (canBid && !iAmWinning && (auctionPhase === "bidding" || auctionPhase === "idle")) ? 1 : 0.4 }}
              disabled={!canBid || iAmWinning || (auctionPhase !== "idle" && auctionPhase !== "bidding")}
              onClick={() => onUserBid(nextBid)}
            >
              🏏 BID {cr(nextBid)}
            </button>
            <button
              style={{ height: 56, fontSize: 13, background: "var(--surface2)", border: `1px solid ${myColor}55`, borderRadius: 8, color: myColor, cursor: "pointer", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em" }}
              onClick={() => { setCustomOpen(o => !o); setCustomVal(String(nextBid)); }}
              disabled={iAmWinning || (auctionPhase !== "idle" && auctionPhase !== "bidding")}
              title="Open the bid directly at a higher amount"
            >
              💬 Custom Bid
            </button>
          </div>

          {/* Custom bid inline entry */}
          {customOpen && (
            <div style={{ marginTop: 8, display: "flex", gap: 8, alignItems: "center", background: "var(--surface2)", borderRadius: 8, padding: "8px 10px", border: `1px solid ${myColor}44` }}>
              <span style={{ fontSize: 12, color: "var(--text3)", fontWeight: 700 }}>Bid ₹</span>
              <input
                type="number" step="0.25" min={nextBid} max={myPurse} value={customVal}
                onChange={e => setCustomVal(e.target.value)}
                style={{ width: 90, fontSize: 15, fontWeight: 800, fontFamily: "'JetBrains Mono',monospace", padding: "6px 8px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
              />
              <span style={{ fontSize: 12, color: "var(--text3)" }}>Cr</span>
              {(() => {
                const v = parseFloat(customVal);
                const ok = v >= nextBid && v <= myPurse;
                return (
                  <button
                    className="btn btn-primary" style={{ height: 40, fontSize: 13, marginLeft: "auto", opacity: ok ? 1 : 0.4 }}
                    disabled={!ok}
                    onClick={() => { onUserBid(v); setCustomOpen(false); }}
                  >Place {cr(v || 0)}</button>
                );
              })()}
              <span style={{ fontSize: 10, color: "var(--text3)" }}>min {cr(nextBid)}</span>
            </div>
          )}

          <div style={{ marginTop: 10, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
            <button
              className="btn btn-danger"
              style={{ height: 46, fontSize: 13 }}
              onClick={onPassPlayer}
              disabled={auctionPhase === "sold"}
              title="Don't bid on this player — move to the next"
            >
              Pass
            </button>
            <button
              style={{ height: 46, fontSize: 11, background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text2)", cursor: "pointer", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em" }}
              onClick={onSkipSet}
              disabled={auctionPhase === "sold"}
              title="Move to the next set without buying anyone here"
            >
              Skip Set
            </button>
            <button
              style={{ height: 46, fontSize: 11, background: "rgba(106,169,255,0.12)", border: "1px solid rgba(106,169,255,0.3)", borderRadius: 8, color: "var(--accent2)", cursor: "pointer", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em" }}
              onClick={onAutoPlay}
              title="Autoplay the rest of the auction by budget and needs"
            >
              Skip Auction
            </button>
          </div>
          {/* My purse + squad strip */}
          <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ background: "var(--surface2)", borderRadius: 8, padding: "6px 14px", display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ fontSize: 9, color: "var(--text3)", fontWeight: 700, textTransform: "uppercase" }}>My Purse</div>
              <div className="mono" style={{ fontSize: 16, fontWeight: 900, color: myPurse < 10 ? "var(--red)" : "var(--brand)" }}>{cr(myPurse)}</div>
            </div>
            <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, padding: "6px 12px", background: "var(--surface2)", borderRadius: 8, fontSize: 11 }}>
              <TLogo team={myTeam} size={20} />
              <span style={{ color: "var(--text2)", fontWeight: 700 }}>{myTeam}</span>
              {(() => {
                const sq = (mySquad && mySquad.length > 0) ? mySquad : (allSquads?.[myTeam] || []);
                return (<>
                  <span style={{ color: "var(--text3)" }}>{sq.length}/25</span>
                  <span style={{ color: "var(--text3)" }}>· {sq.filter(p => p.overseas).length}/8 OS</span>
                  <span style={{ color: "var(--text3)", marginLeft: "auto" }}>
                    {sq.filter(p => p.role === "BAT" || p.role === "WK").length} bat ·{" "}
                    {sq.filter(p => p.role === "BOWL" || p.role === "AR").length} bowl
                  </span>
                </>);
              })()}
            </div>
          </div>
        </div>

        {/* ── RIGHT: Tabbed panel ── */}
        <div className="auction-right">
          {/* Tab bar */}
          <div style={{ display: "flex", borderBottom: "1px solid var(--border)", background: "var(--surface)", flexShrink: 0 }}>
            {[
              { id: "pool",    label: `Pool (${pool.length})` },
              { id: "squad",   label: `My Squad (${((mySquad&&mySquad.length>0)?mySquad:(allSquads?.[myTeam]||[])).length})` },
              { id: "budgets", label: "Budgets" },
              { id: "log",     label: `Log (${auctionLog?.length || 0})` },
            ].map(tab => (
              <button
                key={tab.id}
                className={`rtab${rightTab === tab.id ? " active" : ""}`}
                onClick={() => setRightTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Pool tab */}
          {rightTab === "pool" && (
            <div style={{ overflowY: "auto", flex: 1 }}>
              <SetPoolPanel pool={pool} />
            </div>
          )}

          {/* My squad tab */}
          {rightTab === "squad" && (
            <div style={{ overflowY: "auto", flex: 1 }}>
              <MySquadPanel squad={mySquad} myTeam={myTeam} allSquads={allSquads} />
            </div>
          )}

          {/* Budgets tab */}
          {rightTab === "budgets" && (
            <div style={{ overflowY: "auto", flex: 1 }}>
              {Object.keys(TEAM_META).map(t => {
                const purse  = purseRegistry[t] || 0;
                const squad  = allSquads[t] || [];
                const isMe   = t === myTeam;
                const tColor = TEAM_META[t]?.color || "var(--border)";
                return (
                  <div key={t} style={{
                    display: "flex", alignItems: "center", gap: 10,
                    padding: "10px 14px", borderBottom: "1px solid var(--border2)",
                    background: isMe ? `${tColor}12` : "transparent",
                  }}>
                    <TLogo team={t} size={56} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 800, color: isMe ? tColor : "var(--text)" }}>
                        {t}{isMe && " ★"}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text3)" }}>{squad.length}/25 players</div>
                    </div>
                    <div className="mono" style={{
                      fontSize: 18, fontWeight: 900,
                      color: purse < 5 ? "var(--red)" : purse < 20 ? "var(--amber)" : "var(--brand)",
                    }}>
                      {cr(purse)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Bid log tab */}
          {rightTab === "log" && (
            <div style={{ overflowY: "auto", flex: 1 }}>
              {(!auctionLog || !auctionLog.length) && (
                <div style={{ padding: "24px 14px", textAlign: "center", color: "var(--text3)", fontSize: 12 }}>No bids yet</div>
              )}
              {[...(auctionLog || [])].reverse().map((entry, i) => {
                const teamName  = entry.team ? (TEAM_META[entry.team]?.name || entry.team) : null;
                const teamColor = entry.team ? (TEAM_META[entry.team]?.color || "var(--text2)") : "var(--text3)";
                return (
                <div key={i} style={{
                  display: "flex", alignItems: "center", gap: 10,
                  padding: "8px 14px", borderBottom: "1px solid var(--border2)",
                  opacity: entry.passed ? 0.5 : 1,
                }}>
                  {entry.passed ? (
                    <div style={{ width: 48, height: 48, borderRadius: 6, background: "var(--surface2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>↩</div>
                  ) : entry.unsold ? (
                    <div style={{ width: 48, height: 48, borderRadius: 6, background: "var(--surface2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "var(--text3)", fontWeight: 800 }}>—</div>
                  ) : entry.team ? (
                    <TLogo team={entry.team} size={48} />
                  ) : (
                    <div style={{ width: 48, height: 48, borderRadius: 6, background: "var(--surface2)" }} />
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: entry.passed ? "var(--text3)" : entry.unsold ? "var(--text3)" : teamColor, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {entry.passed ? "PASSED" : entry.unsold ? "UNSOLD" : (teamName || "—")}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{entry.player}</div>
                  </div>
                  {!entry.passed && !entry.unsold && (
                    <div className="mono" style={{ fontSize: 16, fontWeight: 900, color: entry.final ? "var(--gold)" : "var(--text2)", flexShrink: 0 }}>
                      {cr(entry.bid)}{entry.final && " ✓"}
                    </div>
                  )}
                </div>
              );})}
            </div>
          )}

          {/* Next player preview strip at bottom */}
          {pool[1] && (
            <div style={{ borderTop: "1px solid var(--border)", padding: "10px 14px", display: "flex", alignItems: "center", gap: 10, flexShrink: 0, background: "var(--surface)" }}>
              <div style={{ fontSize: 9, fontWeight: 700, color: "var(--text3)", textTransform: "uppercase", flexShrink: 0 }}>Up Next</div>
              <PlayerImg player={pool[1]} style={{ width: 32, height: 32, borderRadius: 6, objectFit: "cover", objectPosition: "top center", flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{pool[1].name}</div>
                <div style={{ fontSize: 10, color: "var(--text3)" }}>{ROLE_LABEL[pool[1].role]} · Base {cr(pool[1].basePrice)}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};