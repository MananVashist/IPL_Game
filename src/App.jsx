// src/App.jsx
import React, { useState, useEffect, useCallback, useRef } from "react";
import { TEAM_META, VENUES, SQUADS_BASE_DATA, FREE_AGENTS, DEFAULT_LINEUPS, getSquadWeaknesses } from "./Data";
import { simulateFullMatch, resumeMatch, simulateLeagueStageBackplane, preMatchFitnessCheck, postMatchFatigueUpdate } from "./MatchEngine";
import { computeFormMultiplier, generateMatchConditions, assignAuctionSets, getAuctionBasePrice } from "./EngineUtils";
import { MainMenu, FranchiseSelector, PointsTableUI, SquadDashboard, TopBar, HelpBanner, getTeamAccent, getTeamAccentDeep } from "./SharedComponents";
import { AuctionUI } from "./AuctionComponents";
import { MatchdayTacticsUI, BallByBallVisualizer, BetweenInningsScreen, MatchResultUI, TimeoutModal } from "./MatchComponents";
import { PlayoffBracketUI, TrophyScreen, SeasonTransitionOverlay, EliminationPopup } from "./PlayoffComponents";
// ─── GLOBAL CSS ───────────────────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700;800&family=Barlow+Condensed:wght@600;700;800;900&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700;800&display=swap');
  *, *::before, *::after { box-sizing:border-box; margin:0; padding:0; }
  
  .hide-on-mobile { display: none; }
  @media (min-width: 768px) {
    .hide-on-mobile { display: block; }
  }

  /* Muted light theme. Franchise colours are deliberately NOT wired into --brand
     (saturated team hues are unreadable as an accent on a light surface — CSK
     yellow on white). Team colour appears only as crests, spines and badges. */
  :root {
    --bg:#f7f8f7;
    --surface:#ffffff;
    --surface2:#edf2ee;
    --border:#e3e7e4;
    --border2:#eff2f0;
    --text:#1e2523;
    --text2:#626c68;
    --text3:#8a938f;
    /* Default accent before a franchise is picked. Was #5c8a73 — only 20%
       HSL saturation, effectively grey at small sizes. This is the same hue
       run through getTeamAccent's contrast formula (see SharedComponents.jsx)
       against a properly saturated seed, so it matches the post-selection
       look rather than reading as a washed-out placeholder. */
    --brand:#1a8457;
    --brand-dim:#e9f7f1;
    --brand-deep:#136240;
    --accent2:#6b8cae;
    --red:#b5544b;
    --red-dim:#f7edec;
    --gold:#a67c2e;
    --amber:#b5822e;
    --blue:#6b8cae;
    --green:#1a8457;
    --shadow:0 1px 2px rgba(30,37,35,0.04), 0 8px 24px rgba(30,37,35,0.06);
    --max-width:1400px;
  }

  html,body,#root { height:100%; background-color:var(--bg); color:var(--text); font-family:'Inter',sans-serif; font-size:14px; -webkit-font-smoothing:antialiased; }
  .mono    { font-family:'JetBrains Mono',monospace; }
  .display { font-family:'Sora',sans-serif; font-weight:700; letter-spacing:-0.01em; }
  .display-caps { font-family:'Sora',sans-serif; font-weight:700; text-transform:uppercase; letter-spacing:0.02em; }
  .app     { min-height:100vh; display:flex; flex-direction:column; position:relative; z-index:1; }

  /* Single background layer for every phase: paper + dot grid + soft tints.
     Must stay at z-index -1 — a fixed layer at z-index 0 paints ABOVE static
     page content and blanks the screen. */
  .dynamic-bg {
    position:fixed; top:0; left:0; width:100%; height:100%; z-index:-1; overflow:hidden;
    background-image:
      radial-gradient(rgba(30,37,35,0.05) 1px, transparent 1px),
      radial-gradient(circle at 15% 30%, var(--brand-dim) 0%, transparent 45%),
      radial-gradient(circle at 85% 70%, var(--brand-dim) 0%, transparent 45%);
    background-size:22px 22px, auto, auto;
    background-color:var(--bg);
    transition:background-image 0.8s ease, background-color 0.8s ease;
  }
  @keyframes bgPulse { 0%,100% { opacity:0.12 } 50% { opacity:0.18 } }

  .screen { flex:1; padding:20px 16px 80px; width:100%; max-width:var(--max-width); margin:0 auto; }

  .topbar {
    display:flex; align-items:center; justify-content:space-between;
    padding:12px 20px; background:var(--surface); backdrop-filter:blur(20px);
    -webkit-backdrop-filter:blur(20px); border-bottom:1px solid var(--border);
    position:sticky; top:0; z-index:200;
  }

  .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:12px 20px; border-radius:8px; font-size:14px; font-weight:700; font-family:'Inter',sans-serif; cursor:pointer; border:none; transition:all 0.2s; text-transform:uppercase; letter-spacing:0.04em; }
  .btn-primary   { background:var(--brand); color:#fff; }
  .btn-primary:hover { background:var(--brand-deep); transform:translateY(-1px); }
  .btn-secondary { background:var(--surface2); color:var(--text); border:1px solid var(--border); }
  .btn-secondary:hover { background:#e2eae5; }
  .btn-danger    { background:var(--red-dim); color:var(--red); border:1px solid var(--red); }
  .btn-full      { width:100%; }
  .btn:disabled  { opacity:0.4; cursor:not-allowed; transform:none; }

  /* Primary screen CTA that stays reachable on very long scroll pages (the
     pre-auction / post-auction squad screens run to ~13,000px on mobile, which
     buried the "enter auction" button ~16 viewports down). */
  .sticky-cta {
    position:sticky; bottom:0; z-index:150;
    margin:20px -16px 0; padding:14px 16px;
    background:linear-gradient(to top, var(--bg) 62%, transparent 100%);
  }

  .card    { background:var(--surface); backdrop-filter:blur(16px); -webkit-backdrop-filter:blur(16px); border:1px solid var(--border); border-radius:16px; padding:20px; margin-bottom:16px; box-shadow:var(--shadow); }
  .card-sm { background:var(--surface2); border:1px solid var(--border2); border-radius:12px; padding:12px; }

  .label { font-size:11px; font-weight:700; letter-spacing:0.08em; color:var(--text3); text-transform:uppercase; }
  .text-center { text-align:center; }
  .text-green  { color:var(--green); }
  .mt-16       { margin-top:16px; }

  .badge        { display:inline-flex; align-items:center; padding:3px 8px; border-radius:6px; font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; }
  .badge-blue   { background:#eef2f7; color:#4a6b8c; border:1px solid #d5e0ea; }
  .badge-amber  { background:#f7f1e6; color:#8c6520; border:1px solid #e9dcc4; }
  .badge-green  { background:#edf2ee; color:#456b58; border:1px solid #d3e0d8; }

  .tbl { width:100%; border-collapse:collapse; }
  .tbl th { padding:10px 16px; text-align:left; font-size:11px; font-weight:700; color:var(--text3); text-transform:uppercase; letter-spacing:0.06em; background:var(--surface2); border-bottom:1px solid var(--border); }
  .tbl td { padding:12px 16px; border-bottom:1px solid var(--border2); }
  .tbl tr:last-child td { border-bottom:none; }
`;

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const SAVE_KEY = "ipl_sim_save_v6";
const VENUE_KEYS = Object.keys(VENUES);

function getBidIncrement(current) {
  if (current < 5.0)  return 0.25;
  if (current < 10.0) return 0.50;
  return 1.00;
}

function getAICeiling(player, team, squad, purse, overseasFeeCap = 0) {
  if (player.overseas && squad.filter(p => p.overseas).length >= 8) return null;
  if (squad.length >= 25 || purse < 0.5) return null;
  let v = player.salary || (player.basePrice * 3) || 1.0;
  if (player.rating >= 90) v = Math.max(v, 16.0);
  else if (player.rating >= 80) v = Math.max(v, 4.0);
  const remainingSlots = Math.max(0, 18 - (squad.length + 1));
  const minReserve = remainingSlots * 0.30;
  let ceil = Math.min(purse - minReserve - 0.30, v * (Math.random() * 0.4 + 0.8));
  // C6b: mini-auction overseas signing fee cap (₹18Cr).
  if (overseasFeeCap && player.overseas) ceil = Math.min(ceil, overseasFeeCap);
  return ceil;
}

// 14-match schedule: each of 9 opponents once + 5 rematches
function generateSeasonSchedule(myTeam) {
  const opponents = Object.keys(TEAM_META).filter(t => t !== myTeam);
  const matchups  = [...opponents, ...opponents.slice(0, 5)]; // 9 + 5 = 14
  return matchups.map((opp, i) => ({
    id: i + 1,
    opponent: opp,
    venue: VENUES[VENUE_KEYS[i % VENUE_KEYS.length]],
    result: null,
    scoreDisplay: null,
  }));
}

// Resolve starting XI from default lineup, padded with squad members if needed
function resolveDefaultXI(team, squad) {
  const defaults  = DEFAULT_LINEUPS[team] || [];
  const squadIds  = squad.map(p => p.id);
  const valid     = defaults.filter(id => squadIds.includes(id));
  if (valid.length >= 11) return valid.slice(0, 11);
  const extra = squad.filter(p => !valid.includes(p.id)).map(p => p.id);
  return [...valid, ...extra].slice(0, 11);
}

// Phases that cannot be safely restored from localStorage (pool/match data is gone)
const VOLATILE_PHASES = new Set(["tactics", "live_match", "between_innings", "post_match", "auction", "playoffs", "trophy"]);

// ─── APP ──────────────────────────────────────────────────────────────────────
export default function App() {
  // ── Core campaign state ────────────────────────────────────────────────────
  const [phase,         setPhase]         = useState("menu");
  const [gameMode,      setGameMode]      = useState(null); // <-- Added state
  const [seasonYear,    setSeasonYear]    = useState(2027); // <-- Added state
  const [myTeam,        setMyTeam]        = useState(null);
  const [allSquads,     setAllSquads]     = useState({});
  const [mySquad,       setMySquad]       = useState([]);
  const [purseRegistry, setPurseRegistry] = useState({});
  const [schedule,      setSchedule]      = useState([]);
  const [standings,     setStandings]     = useState([]);
  const [matchResults,  setMatchResults]  = useState([]); // ['won'|'lost']
  const [squadXI,       setSquadXI]       = useState([]); // B5: persisted squad-screen Playing XI (ordered ids); match-day is a per-match override (Q6)
  const [seasonCaptain, setSeasonCaptain] = useState(null); // D2/interim: captain set ONCE and preserved for the season (no per-match replace)

  const GAME_MODE_CONFIG = {
    mini: {
      purse: 130,          // IPL 2027 real auction cap (2025:120 -> 2026:125 -> 2027:130). A1 fix — do NOT lower to 120; seeded squads cost up to ~125 (2026 auction) and would go negative.
      maxRetentions: 6,
      rtmCards: 0,
      retentionDeductions: { capped: [18, 14, 11], uncapped: [4, 4], overseas: [18, 18] },
      label: "Mini Auction 2027",
      // B6 / PART 7.2: mini is RELEASE-based (not retention-based). Squad carries
      // over; you release underperformers and top up from the released pool. No
      // retention limit — so the copy must NOT say "max 6 retentions".
      releaseBased: true,
      squadNote: "Squad carries over — release underperformers, no retention limit",
      overseasFeeCap: 18,   // C6b: mini-auction overseas signing fee capped at ₹18Cr
    },
    mega: {
      purse: 130,          // IPL 2027 real auction cap — see mini note above.
      maxRetentions: 6,
      rtmCards: 1,
      retentionDeductions: { capped: [18, 14, 11], uncapped: [4, 4], overseas: [18, 18] },
      label: "Mega Auction 2027",
      releaseBased: false,
      squadNote: "Retain up to 6 (max 5 capped, 2 uncapped) + RTM",
    },
    fresh: {
      purse: 130,
      maxRetentions: 0,
      rtmCards: 0,
      retentionDeductions: { capped: [], uncapped: [], overseas: [] },
      label: "Fresh Slate",
      releaseBased: false,
      squadNote: "No retentions — full open auction",
    }
  };

  const activeModeConfig = GAME_MODE_CONFIG[gameMode] || GAME_MODE_CONFIG.mini;
  const basePurse = activeModeConfig.purse;
  const inflation = (seasonYear - 2027) * 5;
  const activePurseCap = basePurse + inflation;

  // ── Auction state ──────────────────────────────────────────────────────────
  const [auctionPool,      setAuctionPool]      = useState([]);
  const [currentBid,       setCurrentBid]       = useState(0);
  const [bidLeader,        setBidLeader]        = useState(null);
  const [auctionLog,       setAuctionLog]       = useState([]);
  const [auctionPhase,     setAuctionPhase]     = useState("idle");
  const [lastBidTimestamp, setLastBidTimestamp] = useState(0);

  const hammerTimer          = useRef(null);
  const aiTimer              = useRef(null);
  const aiCeilings           = useRef({});
  const pendingAuctionStart  = useRef(null);   // set by lockPreAuction, consumed by effect
  const auctionInitialized   = useRef(false);  // prevents double-start on idle state changes
  const unsoldRef            = useRef([]);     // C5: players who went unsold, for the accelerated round
  const acceleratedDone      = useRef(false);  // C5: guards the accelerated round to run once

  // ── Match flow state ───────────────────────────────────────────────────────
  const [currentMatch,     setCurrentMatch]     = useState(null);
  const [matchTactics,     setMatchTactics]     = useState({ batXI: [], bowlXI: [], toss: "bat", gameplan: "balanced", ppStrategy: "build" });
  const [pausedMatchData,  setPausedMatchData]  = useState(null);  // between innings
  const [matchScorecard,   setMatchScorecard]   = useState(null);  // final result
  const [liveInnings,      setLiveInnings]      = useState(null);  // innings object for visualizer
  const [liveInningsNum,   setLiveInningsNum]   = useState(1);
  const [showTimeoutModal, setShowTimeoutModal] = useState(false);
  const [timeoutMode,      setTimeoutMode]      = useState("mid_innings"); // 'mid_innings' | 'between_innings'
  const [timeoutUsed,      setTimeoutUsed]      = useState(false); // resets each match
  const [matchConditions,  setMatchConditions]  = useState("Clear"); // rolled when entering tactics screen

  // ── Playoff + season summary state ────────────────────────────────────────
  const [playoffData,    setPlayoffData]    = useState(null);  // bracket state
  const [seasonInsights, setSeasonInsights] = useState([]);    // array of insights[] per match
  const [showTransition, setShowTransition] = useState(false); // IPL YYYY overlay
  const [transitionYear, setTransitionYear] = useState(null);  // year shown in overlay
  const [showElimination,setShowElimination]= useState(false); // eliminated popup
  const [eliminationRound,setEliminationRound]=useState(null);

  
  // ── localStorage: load on mount — always start at menu, data restored on Continue ──
  useEffect(() => {
    // Phase is intentionally NOT restored here — app always opens at main menu.
    // State is restored only when the user explicitly clicks "Continue Game".
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── localStorage: mirror primary data buckets on every change ──────────────
  useEffect(() => {
    if (!myTeam) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        phase: VOLATILE_PHASES.has(phase) ? "season" : phase,
        gameMode, myTeam, allSquads, mySquad, purseRegistry,
        schedule, standings, matchResults, seasonCaptain,
      }));
    } catch (_) {}
  }, [phase, allSquads, schedule, standings, mySquad, purseRegistry, matchResults, seasonCaptain]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Scroll to top on every phase change ───────────────────────────────────
  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [phase]);

  // ── Theming: franchise colour drives --brand once a team is picked ─────────
  // Raw TEAM_META.color (tuned for logos on a dark surface) is exposed as
  // --team unchanged, for crests/spines/logo chrome. --brand/--brand-dim/
  // --brand-deep get the WCAG-AA-safe derivative from getTeamAccent so buttons
  // and highlighted text stay readable on the light surface for every
  // franchise, not just the ones whose raw colour happens to be dark already
  // (CSK yellow, MI cyan, GT teal and LSG green all fail 4.5:1 unmodified).
  useEffect(() => {
    const meta = myTeam && TEAM_META[myTeam];
    const rootStyle = document.documentElement.style;
    if (meta) {
      const accent = getTeamAccent(meta.color);
      rootStyle.setProperty("--team",       meta.color);
      rootStyle.setProperty("--team-dim",   meta.color + "1f");
      rootStyle.setProperty("--brand",      accent);
      rootStyle.setProperty("--brand-dim",  accent + "1a");
      rootStyle.setProperty("--brand-deep", getTeamAccentDeep(meta.color));
    } else {
      ["--team", "--team-dim", "--brand", "--brand-dim", "--brand-deep"].forEach(v => rootStyle.removeProperty(v));
    }
  }, [myTeam]);

  // ── Auction: fire first lot once phase transitions to "auction" ───────────
  useEffect(() => {
    if (phase !== "auction") { auctionInitialized.current = false; return; }
    if (auctionInitialized.current || !pendingAuctionStart.current) return;
    auctionInitialized.current = true;
    const { pool, squads, purses } = pendingAuctionStart.current;
    pendingAuctionStart.current = null;
    setTimeout(() => startNewLot(pool, squads, purses), 500);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // B5: seed the squad-screen Playing XI (default lineup) once, on entering the
  // post-auction squad screen. User edits persist; released players leave empty slots.
  useEffect(() => {
    if (phase === "squad" && mySquad?.length && squadXI.length === 0) {
      setSquadXI(resolveDefaultXI(myTeam, mySquad));
    }
  }, [phase, mySquad]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Auction helpers ────────────────────────────────────────────────────────
  const clearTimers = useCallback(() => { clearTimeout(aiTimer.current); clearTimeout(hammerTimer.current); }, []);

  const startNewLot = useCallback((pool, squads, purses) => {
    const player = pool[0];
    if (!player) return;
    clearTimers();
    const ceilings = {};
    Object.keys(TEAM_META).forEach(t => { ceilings[t] = getAICeiling(player, t, squads[t] || [], purses[t] || 0, activeModeConfig.overseasFeeCap); });
    aiCeilings.current = ceilings;
    setCurrentBid(player.basePrice); setBidLeader(null);
    setAuctionPhase("bidding");
    scheduleNextAIAction(player.basePrice, null, player, squads, purses, ceilings);
  }, [clearTimers]); // eslint-disable-line react-hooks/exhaustive-deps

  const scheduleNextAIAction = (activeBid, activeLeader, player, squads, purses, ceilings) => {
    clearTimers();
    let bestTeam = null, bestBid = activeBid;
    // C1 GUARD — NEVER include userTeamId (myTeam) in this AI bid loop. The user's
    // team only ever bids via explicit handleUserBid (the bid button). The sole
    // path where AI bids for the user is the opt-in AUTO PLAY button (handleAutoPlay).
    const others = Object.keys(TEAM_META).filter(t => t !== activeLeader && t !== myTeam);
    others.sort(() => Math.random() - 0.5).forEach(t => {
      if (bestTeam) return;
      const c = ceilings[t];
      if (c && c >= activeBid && purses[t] >= activeBid) {
        bestTeam = t;
        bestBid  = activeBid === player.basePrice && !activeLeader ? activeBid : activeBid + getBidIncrement(activeBid);
      }
    });
    if (bestTeam) {
      aiTimer.current = setTimeout(() => {
        setCurrentBid(bestBid); setBidLeader(bestTeam); setLastBidTimestamp(Date.now());
        setAuctionLog(p => [...p, { player: player.name, team: bestTeam, bid: bestBid, final: false }]);
        scheduleNextAIAction(bestBid, bestTeam, player, squads, purses, ceilings);
      }, 1000 + Math.random() * 1500);
    } else {
      startHammerSequence(activeLeader);
    }
  };

  const startHammerSequence = (leader) => {
    hammerTimer.current = setTimeout(() => {
      setAuctionPhase("going_once");
      hammerTimer.current = setTimeout(() => {
        setAuctionPhase("going_twice");
        hammerTimer.current = setTimeout(() => { setAuctionPhase("sold"); }, 2000);
      }, 2000);
    }, 2500);
  };

  // C5: when the main pool empties, re-offer unsold players ONCE in an accelerated
  // round; then finish to the squad screen. unsoldRef collects players that went
  // unsold; acceleratedDone guards against looping.
  const startAcceleratedOrFinish = (sq, pu) => {
    if (!acceleratedDone.current && unsoldRef.current.length > 0) {
      acceleratedDone.current = true;
      const revived = unsoldRef.current.map(p => ({ ...p, team: null }));
      unsoldRef.current = [];
      setAuctionLog(p => [...p, { player: `— ACCELERATED ROUND — ${revived.length} unsold players re-enter —`, team: null, bid: null, final: false, accelerated: true }]);
      setAuctionPool(revived); setCurrentBid(0); setBidLeader(null); setAuctionPhase("idle");
      setTimeout(() => startNewLot(revived, sq, pu), 1200);
    } else {
      setTimeout(() => setPhase("squad"), 2000);
    }
  };

  // Process SOLD lot
  useEffect(() => {
    if (auctionPhase !== "sold") return;
    clearTimers();
    const player = auctionPool[0];
    if (!player) return;
    const winner = bidLeader, finalBid = currentBid || player.basePrice;
    const updSq = { ...allSquads }, updP = { ...purseRegistry };
    if (winner) {
      updSq[winner] = [...(updSq[winner] || []), { ...player, salary: finalBid, team: winner }];
      updP[winner]  = Math.max(0, (updP[winner] || 0) - finalBid);
    }
    if (!winner) unsoldRef.current.push(player);   // C5: collect for the accelerated round
    setAuctionLog(p => [...p, { player: player.name, team: winner, bid: finalBid, final: true, unsold: !winner }]);
    setAllSquads(updSq); setPurseRegistry(updP);
    if (winner === myTeam) setMySquad(updSq[myTeam]);
    const newPool = auctionPool.slice(1);
    setAuctionPool(newPool); setCurrentBid(0); setBidLeader(null);
    if (newPool.length === 0) { startAcceleratedOrFinish(updSq, updP); }
    else { setTimeout(() => startNewLot(newPool, updSq, updP), 3000); setAuctionPhase("idle"); }
  }, [auctionPhase]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleUserBid = (amount) => {
    // C6b: enforce the mini-auction ₹18Cr overseas signing-fee cap on the user too.
    const lot = auctionPool[0];
    if (activeModeConfig.overseasFeeCap && lot?.overseas && amount > activeModeConfig.overseasFeeCap) {
      setAuctionLog(p => [...p, { player: lot.name, team: myTeam, bid: null, final: false, note: `Overseas fee capped at ₹${activeModeConfig.overseasFeeCap}Cr in the mini auction` }]);
      return;
    }
    clearTimers(); setCurrentBid(amount); setBidLeader(myTeam); setAuctionPhase("bidding"); setLastBidTimestamp(Date.now());
    setAuctionLog(p => [...p, { player: auctionPool[0].name, team: myTeam, bid: amount, final: false }]);
    scheduleNextAIAction(amount, myTeam, auctionPool[0], allSquads, purseRegistry, aiCeilings.current);
  };

  // Pass on current player — advance to next lot immediately (no bid from user)
  const handlePassPlayer = () => {
    clearTimers();
    const player = auctionPool[0];
    if (!player) return;
    setAuctionLog(p => [...p, { player: player.name, team: myTeam, bid: null, final: false, passed: true }]);
    // If nobody bid: mark unsold, advance
    if (!bidLeader) {
      unsoldRef.current.push(player);   // C5: collect for the accelerated round
      setAuctionLog(p => [...p, { player: player.name, team: null, bid: null, final: true, unsold: true }]);
      const newPool = auctionPool.slice(1);
      setAuctionPool(newPool); setCurrentBid(0); setBidLeader(null);
      if (newPool.length === 0) { startAcceleratedOrFinish(allSquads, purseRegistry); }
      else { setAuctionPhase("idle"); setTimeout(() => startNewLot(newPool, allSquads, purseRegistry), 800); }
    } else {
      // Someone else is winning — user passes, hammer falls for current leader
      startHammerSequence(bidLeader);
    }
  };

  // Skip remaining players in current set — move them to end of pool
  const handleSkipSet = () => {
    clearTimers();
    const currentSetId = auctionPool[0]?.setCategory;
    if (!currentSetId) return;
    const inSet  = auctionPool.filter(p => p.setCategory === currentSetId);
    const others = auctionPool.filter(p => p.setCategory !== currentSetId);
    const newPool = [...others, ...inSet];
    setAuctionPool(newPool); setCurrentBid(0); setBidLeader(null); setAuctionPhase("idle");
    setTimeout(() => startNewLot(newPool, allSquads, purseRegistry), 300);
  };

  // Auto-play: INTENTIONAL opt-in — AI takes over the user's bidding for the rest
  // of the pool (triggered only by the AUTO PLAY button). This is the one place
  // myTeam is deliberately included in AI bidding (line ~"t === myTeam ? ceil"),
  // by user request. NOT the C1 bug — see the C1 GUARD note in scheduleNextAIAction.
  const handleAutoPlay = () => {
    if (auctionPool.length === 0) return;
    // Run entire remaining pool as AI for user's team
    const autoRun = (pool, squads, purses) => {
      if (pool.length === 0) {
        // C5: accelerated round for unsold players (stays in AUTO PLAY / auto-run).
        if (!acceleratedDone.current && unsoldRef.current.length > 0) {
          acceleratedDone.current = true;
          const revived = unsoldRef.current.map(p => ({ ...p, team: null })); unsoldRef.current = [];
          setAuctionLog(prev => [...prev, { player: `— ACCELERATED ROUND — ${revived.length} unsold players re-enter —`, team: null, bid: null, final: false, accelerated: true }]);
          // 6.6: keep the displayed pool in sync so "AUCTION COMPLETE" doesn't flash
          // prematurely during the accelerated auto-run (it was appearing twice).
          setAuctionPool(revived);
          setTimeout(() => autoRun(revived, squads, purses), 800);
        } else {
          setTimeout(() => setPhase("squad"), 1500);
        }
        return;
      }
      const player = pool[0];
      const myCurrentSquad = squads[myTeam] || [];
      const myPurse = purses[myTeam] || 0;
      // Decide if AI-user should bid: same ceiling logic
      const ceil = getAICeiling(player, myTeam, myCurrentSquad, myPurse, activeModeConfig.overseasFeeCap);
      // Compute what all AI teams would bid
      const ceilings = {};
      Object.keys(TEAM_META).forEach(t => { ceilings[t] = getAICeiling(player, t, squads[t] || [], purses[t] || 0, activeModeConfig.overseasFeeCap); });
      // Find final winner among all teams including myTeam
      let winnerBid = player.basePrice, winner = null;
      const allTeams = Object.keys(TEAM_META);
      allTeams.sort(() => Math.random() - 0.5);
      let bidding = true;
      while (bidding) {
        bidding = false;
        for (const t of allTeams) {
          const c = t === myTeam ? ceil : ceilings[t];
          const nextB = winnerBid + getBidIncrement(winnerBid);
          if (c && c >= nextB && (purses[t] || 0) >= nextB && winner !== t) {
            winner = t; winnerBid = nextB; bidding = true; break;
          }
        }
      }
      // Apply result
      const updSq = { ...squads }, updP = { ...purses };
      if (winner) {
        updSq[winner] = [...(updSq[winner] || []), { ...player, salary: winnerBid, team: winner }];
        updP[winner]  = Math.max(0, (updP[winner] || 0) - winnerBid);
      }
      if (!winner) unsoldRef.current.push(player);   // C5
      const newPool = pool.slice(1);
      setAuctionPool(newPool); setAllSquads(updSq); setPurseRegistry(updP);
      if (winner === myTeam) setMySquad(updSq[myTeam]);
      setAuctionLog(prev => [...prev, { player: player.name, team: winner, bid: winnerBid, final: true, unsold: !winner }]);
      setCurrentBid(winnerBid); setBidLeader(winner);
      setTimeout(() => autoRun(newPool, updSq, updP), 400);
    };
    clearTimers();
    setAuctionPhase("idle");
    autoRun(auctionPool, allSquads, purseRegistry);
  };

  // ── Campaign handlers ──────────────────────────────────────────────────────
  const selectFranchise = (code) => {
    setMyTeam(code);
    const squads = JSON.parse(JSON.stringify(SQUADS_BASE_DATA));
    const purses = {};
    // <-- Use activeModeConfig.purse here
    Object.keys(TEAM_META).forEach(t => { purses[t] = activeModeConfig.purse; }); 
    setAllSquads(squads); setMySquad(squads[code]); setPurseRegistry(purses);
    setPhase("preauction");
  };

  const lockPreAuction = () => {
    let pool = [...FREE_AGENTS];
    const updSq = { ...allSquads };
    // Correctly compute each team's purse as cap minus their retained squad salaries
    const sysP = {};
    Object.keys(TEAM_META).forEach(t => {
      if (t === myTeam) {
        updSq[t] = mySquad.filter(p => !p.dropped);
        pool.push(...mySquad.filter(p => p.dropped).map(p => ({ ...p, team: null, basePrice: getAuctionBasePrice(p) })));
        sysP[t] = Math.max(0, activePurseCap - updSq[t].reduce((s, p) => s + (p.salary || 0), 0));
      } else {
        // ── C2 / Q5: proactive AI pre-auction releases by mode ──────────────
        const squad = [...(updSq[t] || [])];
        let released = [];
        if (activeModeConfig.releaseBased) {
          // MINI: release expensive underperformers (high salary vs 2026 output +
          // rating). Worse-value players score highest and get released; 3–6 each.
          const releaseCount = 3 + Math.floor(Math.random() * 4);
          released = squad
            .map(p => {
              const perf = ((p.rating || 60) - 60) * 0.5 + (p.ipl26Runs || 0) / 45 + (p.ipl26Wkts || 0) / 2.5;
              return { p, overpay: (p.salary || 0) - perf };
            })
            .filter(s => (s.p.salary || 0) > 2)         // only shed genuinely expensive players
            .sort((a, b) => b.overpay - a.overpay)
            .slice(0, releaseCount)
            .map(s => s.p);
        } else if (activeModeConfig.maxRetentions > 0) {
          // MEGA: keep the best ~6 (blend — cap overseas at 3 so it's not all
          // imports), release the rest into the auction.
          const ranked = [...squad].sort((a, b) => (b.rating || 60) - (a.rating || 60));
          const keep = []; let os = 0;
          for (const p of ranked) {
            if (keep.length >= 6) break;
            if (p.overseas && os >= 3) continue;
            keep.push(p); if (p.overseas) os++;
          }
          released = squad.filter(p => !keep.includes(p));
        } else {
          // FRESH: no retentions — the whole squad enters the pool.
          released = squad;
        }
        const relIds = new Set(released.map(p => p.id));
        updSq[t] = squad.filter(p => !relIds.has(p.id));
        pool.push(...released.map(p => ({ ...p, team: null, basePrice: getAuctionBasePrice(p) })));
        sysP[t] = Math.max(0, activePurseCap - updSq[t].reduce((s, p) => s + (p.salary || 0), 0));
        // Safety net: if somehow still over budget, shed lowest-rated until solvent.
        while (sysP[t] <= 0 && updSq[t].length > 0) {
          const sorted = [...updSq[t]].sort((a, b) => (a.rating || 60) - (b.rating || 60));
          const drop = sorted[0];
          updSq[t] = sorted.slice(1);
          pool.push({ ...drop, team: null, basePrice: getAuctionBasePrice(drop) });
          sysP[t] = Math.max(0, activePurseCap - updSq[t].reduce((s, p) => s + (p.salary || 0), 0));
        }
      }
    });
    // ── C9: assign sets (marquee ×2 → capped by role → uncapped by role →
    // round-2 overflow) and order the pool for bidding. Runtime logic — the
    // stale Data.js `setCat` field is not read anywhere.
    // C6a: mini auctions have no marquee set (M1/M2 stay empty → no marquee lots).
    assignAuctionSets(pool, { noMarquee: gameMode === "mini" });
    // Store exact values so the useEffect can start the first lot after state settles
    pendingAuctionStart.current = { pool, squads: updSq, purses: sysP };
    unsoldRef.current = []; acceleratedDone.current = false;   // C5: reset per auction
    setAuctionPool(pool); setAllSquads(updSq); setPurseRegistry(sysP); setMySquad(updSq[myTeam]);
    setAuctionLog([]); setPhase("auction"); setAuctionPhase("idle");
  };

  // Initialize season (called from squad → proceed)
  const initSeason = useCallback(() => {
    if (standings.length > 0 && schedule.length > 0) {
      // Show transition then go to season
      setTransitionYear(seasonYear);
      setShowTransition(true);
      return;
    }
    const newSchedule  = generateSeasonSchedule(myTeam);
    const newStandings = standings.length > 0 ? standings : Object.keys(TEAM_META).map(t => ({ team: t, played: 0, won: 0, lost: 0, pts: 0, nrr: 0 }));
    setSchedule(newSchedule);
    setStandings(newStandings);
    setTransitionYear(seasonYear);
    setShowTransition(true);
  }, [myTeam, standings, schedule, seasonYear]);

  // Season → tactics transition
  const handlePlayNextMatch = useCallback(() => {
    const next = schedule.find(m => !m.result);
    if (!next) return;
    setCurrentMatch(next);
    const defaultXI = resolveDefaultXI(myTeam, mySquad);
    setMatchTactics({ batXI: defaultXI, bowlXI: defaultXI, toss: "bat", matchupTargets: [] });
    setMatchConditions(generateMatchConditions()); // roll conditions now so toss overlay can analyse them
    setPhase("tactics");
  }, [schedule, myTeam, mySquad]);

  // Tactics confirmed (toss already rolled in MatchdayTacticsUI) → simulate Inn1 → live_match
  const handleTacticsConfirm = useCallback((tactics) => {
    setMatchTactics(tactics);
    const fm     = computeFormMultiplier(matchResults);
    const preRolledToss = { tossWon: tactics.tossWon, userBatsFirst: tactics.userBatsFirst };
    const paused = simulateFullMatch(mySquad, currentMatch.opponent, allSquads, tactics, currentMatch.venue, {
      conditions: matchConditions, formMultiplier: fm, synergyBonus: false, preRolledToss,
    });
    setPausedMatchData(paused);
    setLiveInningsNum(1);
    setLiveInnings(paused.completedInn1);
    setPhase("live_match");
  }, [mySquad, currentMatch, allSquads, matchResults, matchConditions]);

  // Live match visualizer continue button
  const handleLiveMatchContinue = useCallback(() => {
    if (liveInningsNum === 1) setPhase("between_innings");
    else                      setPhase("post_match");
  }, [liveInningsNum]);

  // Innings break → simulate Inn2 → live_match (Inn2)
  const handleResumeMatch = useCallback((timeoutTactic) => {
    setShowTimeoutModal(false);
    if (timeoutTactic) setTimeoutUsed(true);
    const result = resumeMatch(pausedMatchData, timeoutTactic || null, matchTactics);
    setMatchScorecard(result);
    setLiveInningsNum(2);
    setLiveInnings(result.inn2);
    setPhase("live_match");
  }, [pausedMatchData, matchTactics]);

  // Apply a specific timeout insight (major or minor recommendation)
  const handleApplyInsight = useCallback((insight) => {
    setShowTimeoutModal(false);
    setTimeoutUsed(true);

    // If the insight carries a concrete matchup instruction, fold it into tactics
    let updatedTactics = matchTactics;
    if (insight?.action === 'matchup' && insight.payload) {
      const existing = (matchTactics.matchupTargets || []).filter(t => t.batterId !== insight.payload.batterId);
      updatedTactics = { ...matchTactics, matchupTargets: [...existing, insight.payload] };
      setMatchTactics(updatedTactics);
    }

    if (timeoutMode === "between_innings") {
      // Proceed into innings 2 simulation with the (possibly updated) tactics
      const result = resumeMatch(pausedMatchData, null, updatedTactics);
      setMatchScorecard(result);
      setLiveInningsNum(2);
      setLiveInnings(result.inn2);
      setPhase("live_match");
    }
    // mid_innings: nothing further to do — innings 1 is already simulated and
    // continues revealing; the tactics update will apply automatically if/when
    // the match reaches a fresh simulation pass (e.g. a future timeout/innings 2).
  }, [matchTactics, timeoutMode, pausedMatchData]);

  // Post-match → update state → return to season or playoffs
  const handleMatchComplete = useCallback(() => {
    if (!matchScorecard) { setPhase("season"); return; }
    const won = matchScorecard.won;

    // Accumulate match insights
    if (matchScorecard.insights?.length) {
      setSeasonInsights(prev => [...prev, matchScorecard.insights]);
    }

    setMatchResults(prev => [...prev, won ? "won" : "lost"]);

    const updatedSchedule = schedule.map(m =>
      m.id === currentMatch?.id
        ? { ...m, result: won ? "won" : "lost", scoreDisplay: `${matchScorecard.userScore} vs ${matchScorecard.oppScore}` }
        : m
    );
    setSchedule(updatedSchedule);

    const updatedStandingsBase = standings.map(row => {
      if (row.team === myTeam) {
        return { ...row, played: row.played + 1, won: row.won + (won ? 1 : 0), lost: (row.lost || 0) + (won ? 0 : 1), pts: row.pts + (won ? 2 : 0), nrr: parseFloat(((row.nrr || 0) + (Math.random() * 0.3 - 0.1)).toFixed(3)) };
      }
      if (row.team === currentMatch?.opponent) {
        return { ...row, played: row.played + 1, won: row.won + (!won ? 1 : 0), lost: (row.lost || 0) + (!won ? 0 : 1), pts: row.pts + (!won ? 2 : 0), nrr: parseFloat(((row.nrr || 0) + (Math.random() * 0.3 - 0.1)).toFixed(3)) };
      }
      return row;
    });

    // Apply fatigue from match day. seasonCaptain (4th arg, tactics automation
    // 2026-07-29): a proven captain in the XI mitigates the fatigue-gain rate
    // — see postMatchFatigueUpdate's Flag B doc in MatchEngine.js.
    const updatedMySquad = postMatchFatigueUpdate(mySquad, matchTactics.batXI || [], matchTactics.bowlXI || [], seasonCaptain);
    setMySquad(updatedMySquad);
    setAllSquads(prev => ({ ...prev, [myTeam]: updatedMySquad }));

    // Reset transient match state
    setCurrentMatch(null); setPausedMatchData(null); setMatchScorecard(null);
    setLiveInnings(null);  setLiveInningsNum(1); setTimeoutUsed(false);

    // BUG FIX (2026-07-30): this used to call simulateLeagueStageBackplane on
    // every unplayed fixture after EVERY match. That function unconditionally
    // force-pads every team's `played` to 14 (see its "gap" padding in
    // MatchEngine.js) — it exists only for the explicit "SIM TO PLAYOFFS"
    // skip-ahead (handleSimulateSeason, below), not for normal single-match
    // play. Calling it here silently resolved the entire rest of the season
    // after match 1, every time — the standings table looked frozen/broken
    // because the season was actually already over. Only this one match's
    // result should apply; the rest of the schedule stays untouched until the
    // user plays it (or explicitly skips ahead).
    const finalStandings = updatedStandingsBase;
    setStandings(finalStandings);

    // Check if all 14 matches done → enter playoffs or show season over
    const allPlayed = updatedSchedule.every(m => m.result);
    if (allPlayed) {
      const sorted = [...finalStandings].sort((a, b) => b.pts - a.pts || (b.nrr || 0) - (a.nrr || 0));
      const top4 = sorted.slice(0, 4).map(r => r.team);
      if (top4.includes(myTeam)) {
        // Enter playoffs
        const bracket = buildPlayoffBracket(top4);
        setPlayoffData(bracket);
        setPhase("playoffs");
      } else {
        // Not in top 4 — show elimination popup then transition
        setEliminationRound('league');
        setShowElimination(true);
      }
    } else {
      setPhase("season");
    }
  }, [matchScorecard, currentMatch, myTeam, mySquad, matchTactics, schedule, standings, allSquads, seasonCaptain]);

  // Advance to next season cycle — with transition animation
  const handleNextSeason = useCallback(() => {
    const nextYear = seasonYear + 1;
    setTransitionYear(nextYear);
    setShowTransition(true);
  }, [seasonYear]);

  const doNextSeason = useCallback(() => {
    const nextYear = seasonYear + 1;
    setSeasonYear(nextYear);
    const nextPurseCap = activeModeConfig.purse + ((nextYear - 2027) * 5);
    const newPurses = {};
    Object.keys(TEAM_META).forEach(t => { newPurses[t] = nextPurseCap; });
    setPurseRegistry(newPurses);
    setSchedule([]); setStandings([]); setMatchResults([]);
    setPlayoffData(null); setSeasonInsights([]);
    setShowElimination(false); setShowTransition(false);
    setPhase("preauction");
  }, [seasonYear, activeModeConfig]);

  // ── Playoff helpers ────────────────────────────────────────────────────────

  // Build initial bracket from top4 array [1st, 2nd, 3rd, 4th]
  function buildPlayoffBracket(top4) {
    return {
      q1:   { home: top4[0], away: top4[1], result: null },
      elim: { home: top4[2], away: top4[3], result: null },
      q2:   { home: null,    away: null,    result: null },
      final:{ home: null,    away: null,    result: null },
      champion: null,
    };
  }

  // Sim one playoff match
  function simPlayoffMatch(home, away) {
    const homeSquad = allSquads[home] || [];
    const awaySquad = allSquads[away] || [];
    const hScore = Math.floor(Math.random() * 60) + 150;
    const aScore = Math.floor(Math.random() * 60) + 148;
    const winner = hScore > aScore ? home : away;
    const loser  = winner === home ? away : home;
    return {
      winner, loser,
      scoreDisplay: `${hScore}/${Math.floor(Math.random() * 5) + 5} vs ${aScore}/${Math.floor(Math.random() * 5) + 5}`,
    };
  }

  // Simulate next pending playoff match
  const handlePlayoffSimNext = useCallback(() => {
    if (!playoffData) return;
    const pd = { ...playoffData, q1: { ...playoffData.q1 }, elim: { ...playoffData.elim }, q2: { ...playoffData.q2 }, final: { ...playoffData.final } };

    if (!pd.q1.result) {
      const r = simPlayoffMatch(pd.q1.home, pd.q1.away);
      pd.q1.result = r;
      // Check if user eliminated in Q1
      if (r.loser === myTeam) { setPlayoffData(pd); setEliminationRound('q1'); setShowElimination(true); return; }
    } else if (!pd.elim.result) {
      const r = simPlayoffMatch(pd.elim.home, pd.elim.away);
      pd.elim.result = r;
      // Populate Q2
      pd.q2.home = pd.q1.result?.loser || null;
      pd.q2.away = r.winner;
      if (r.loser === myTeam) { setPlayoffData(pd); setEliminationRound('elim'); setShowElimination(true); return; }
    } else if (!pd.q2.result && pd.q2.home && pd.q2.away) {
      const r = simPlayoffMatch(pd.q2.home, pd.q2.away);
      pd.q2.result = r;
      // Populate Final
      pd.final.home = pd.q1.result?.winner || null;
      pd.final.away = r.winner;
      if (r.loser === myTeam) { setPlayoffData(pd); setEliminationRound('q2'); setShowElimination(true); return; }
    } else if (!pd.final.result && pd.final.home && pd.final.away) {
      const r = simPlayoffMatch(pd.final.home, pd.final.away);
      pd.final.result = r;
      pd.champion = r.winner;
      if (r.loser === myTeam) { setPlayoffData(pd); setEliminationRound('final'); setShowElimination(true); return; }
      // User won or someone else won — go to trophy
      setPlayoffData(pd);
      setPhase("trophy");
      return;
    }
    setPlayoffData(pd);
  }, [playoffData, myTeam, allSquads]);

  // Simulate all remaining playoff matches at once
  const handlePlayoffSimAll = useCallback(() => {
    if (!playoffData) return;
    let pd = { ...playoffData, q1: { ...playoffData.q1 }, elim: { ...playoffData.elim }, q2: { ...playoffData.q2 }, final: { ...playoffData.final } };

    if (!pd.q1.result)   pd.q1.result   = simPlayoffMatch(pd.q1.home, pd.q1.away);
    if (!pd.elim.result) { pd.elim.result = simPlayoffMatch(pd.elim.home, pd.elim.away); pd.q2.home = pd.q1.result.loser; pd.q2.away = pd.elim.result.winner; }
    if (!pd.q2.result && pd.q2.home && pd.q2.away) { pd.q2.result = simPlayoffMatch(pd.q2.home, pd.q2.away); pd.final.home = pd.q1.result.winner; pd.final.away = pd.q2.result.winner; }
    if (!pd.final.result && pd.final.home && pd.final.away) { pd.final.result = simPlayoffMatch(pd.final.home, pd.final.away); pd.champion = pd.final.result.winner; }

    setPlayoffData(pd);

    // Check user result
    const userElimRound = !pd.q1.result?.winner ? null :
      pd.q1.result.loser === myTeam ? 'q1' :
      pd.elim.result?.loser === myTeam ? 'elim' :
      pd.q2.result?.loser === myTeam ? 'q2' :
      pd.final.result?.loser === myTeam ? 'final' : null;

    if (userElimRound) { setEliminationRound(userElimRound); setShowElimination(true); }
    else setPhase("trophy");
  }, [playoffData, myTeam]);

  // Handle simulate-all-league then playoffs
  const handleSimulateSeason = useCallback(() => {
    // Sim all remaining league matches including user's
    const remaining = schedule.filter(m => !m.result);
    if (!remaining.length) return;
    const { updatedStandings, updatedSchedule } = simulateLeagueStageBackplane(remaining, standings, myTeam, allSquads);
    // Mark user's matches too
    const wins = updatedSchedule.filter(m => remaining.some(r => r.id === m.id) && m.result === 'won').length;
    const losses = updatedSchedule.filter(m => remaining.some(r => r.id === m.id) && m.result === 'lost').length;
    setMatchResults(prev => [...prev, ...Array(wins).fill('won'), ...Array(losses).fill('lost')]);
    setSchedule(updatedSchedule);
    setStandings(updatedStandings);
    // Now check top 4
    const sorted = [...updatedStandings].sort((a, b) => b.pts - a.pts || (b.nrr || 0) - (a.nrr || 0));
    const top4 = sorted.slice(0, 4).map(r => r.team);
    if (top4.includes(myTeam)) {
      const bracket = buildPlayoffBracket(top4);
      setPlayoffData(bracket);
      setPhase("playoffs");
    } else {
      setEliminationRound('league');
      setShowElimination(true);
    }
  }, [schedule, standings, myTeam, allSquads]);

  const handleBack = () => {
    if (phase === "preauction")   setPhase("franchise");
    if (phase === "franchise")    setPhase("menu");
    if (phase === "tactics")      setPhase("season");
    if (phase === "post_match")   setPhase("season");
  };

  const nextMatch = schedule.find(m => !m.result);
  const myStanding = standings.find(r => r.team === myTeam);
  const leaguePos  = [...standings].sort((a, b) => b.pts - a.pts || (b.nrr || 0) - (a.nrr || 0)).findIndex(r => r.team === myTeam) + 1;

  const preAuctionPurse = mySquad ? activePurseCap - mySquad.filter(p => !p.dropped).reduce((s, p) => s + (p.salary || 0), 0) : activePurseCap;

  const instructions = {
    franchise:       "Select your franchise to command for the 2027 cycle.",
    preauction:      "Review your core roster. Release players to free up budget.",
    squad:           (standings.length > 0 && schedule.length > 0) ? "My Squad" : "Auction complete. Review your final 25-man roster.",
    season:          `Campaign · Match ${(myStanding?.played || 0) + 1} of 14`,
    tactics:         `Match Day ${currentMatch?.id || ''} — vs ${currentMatch?.opponent || ''}`,
    live_match:      liveInningsNum === 1 ? "Innings 1 — Live" : "Innings 2 — Live",
    between_innings: "Innings Break",
    post_match:      "Match Complete",
    playoffs:        "Playoffs · IPL " + seasonYear,
    trophy:          "Season Complete · IPL " + seasonYear,
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  const teamLogoUrl = myTeam ? TEAM_META[myTeam]?.logo : null;
  const oppColor    = currentMatch ? (TEAM_META[currentMatch.opponent]?.color || "var(--border)") : "var(--border)";

  return (
    <div className="app">
      <style>{CSS}</style>

      {/* Dynamic background — paper + dot grid + team logo watermark */}
      <div className="dynamic-bg" style={{ zIndex: -1 }}>
        {phase !== "menu" && teamLogoUrl ? (
          <img
            src={teamLogoUrl}
            alt=""
            style={{ position: "absolute", right: "-6%", bottom: "-8%", width: "42vw", maxWidth: 500, opacity: 0.12, pointerEvents: "none", animation: "bgPulse 4s ease-in-out infinite" }}
            onError={e => { e.target.style.display = "none"; }}
          />
        ) : (
          <img
            src="/TeamLogos/IPL.png"
            alt=""
            style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: "44vw", maxWidth: 580, opacity: 0.03, pointerEvents: "none" }}
            onError={e => { e.target.style.display = "none"; }}
          />
        )}
      </div>

      {/* Top navigation bar */}
      {phase !== "menu" && (
        <TopBar phase={phase} myTeam={myTeam} onBack={handleBack} onHome={() => { if (window.confirm("Return to main menu? Current progress is saved.")) { setPhase("menu"); } }} instruction={instructions[phase]} />
      )}

      {/* ── MENU ── */}
      {phase === "menu" && (
        <MainMenu
          onStart={(mode) => { localStorage.removeItem(SAVE_KEY); setGameMode(mode); setPhase("franchise"); }}
          hasSave={Boolean(localStorage.getItem(SAVE_KEY))}
          onContinue={() => {
            try {
              const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}");
              if (s.myTeam)        setMyTeam(s.myTeam);
              if (s.allSquads)     setAllSquads(s.allSquads);
              if (s.mySquad)       setMySquad(s.mySquad);
              if (s.purseRegistry) setPurseRegistry(s.purseRegistry);
              if (s.schedule)      setSchedule(s.schedule);
              if (s.standings)     setStandings(s.standings);
              if (s.matchResults)  setMatchResults(s.matchResults);
              if (s.seasonCaptain) setSeasonCaptain(s.seasonCaptain);
              if (s.gameMode)      setGameMode(s.gameMode);
              const ph = s.phase;
              if (!ph || ph === "menu")      setPhase("season");
              else if (ph === "auction")     setPhase("preauction");
              else if (VOLATILE_PHASES.has(ph)) setPhase("season");
              else if (ph === "season" && (!s.schedule || s.schedule.length === 0)) setPhase("squad");
              else setPhase(ph);
            } catch(_) { setPhase("franchise"); }
          }}
        />
      )}

      {/* ── FRANCHISE SELECTION ── */}
      {phase === "franchise" && (
        <div className="screen">
          <FranchiseSelector onSelect={selectFranchise} gameMode={gameMode} onModeChange={setGameMode} />
        </div>
      )}

      {/* ── PRE-AUCTION SQUAD REVIEW ── */}
      {phase === "preauction" && (
        <div className="screen">
          <SquadDashboard
            squad={mySquad}
            team={myTeam}
            purse={preAuctionPurse} // <-- Pass the derived variable here instead of purseRegistry[myTeam]
            activeModeConfig={activeModeConfig}
            onReleaseToggle={id => setMySquad(s => s.map(p => p.id === id ? { ...p, dropped: !p.dropped } : p))}
          />
          <div className="sticky-cta">
            <button className="btn btn-primary btn-full" style={{ height: 60, fontSize: 16 }} onClick={lockPreAuction}>
              Lock Retentions &amp; Enter Auction
            </button>
          </div>
        </div>
      )}

      {/* ── AUCTION ROOM — no .screen wrapper so 100vh grid works ── */}
      {phase === "auction" && (
        <>
          <div style={{ padding: "8px 16px 0" }}>
            <HelpBanner text="You are bidding against 9 AI franchises. Hit RAISE BID to enter. Hit PASS to skip. AI teams drop out when they hit their ceiling. Watch your purse — you need 18 players minimum." />
          </div>
          <AuctionUI
            pool={auctionPool} currentBid={currentBid} bidLeader={bidLeader} myTeam={myTeam}
            purseRegistry={purseRegistry} allSquads={allSquads} auctionPhase={auctionPhase}
            auctionLog={auctionLog} lastBidTimestamp={lastBidTimestamp} mySquad={mySquad}
            onUserBid={handleUserBid} onPassPlayer={handlePassPlayer}
            onSkipSet={handleSkipSet} onAutoPlay={handleAutoPlay}
          />
        </>
      )}

      {/* ── SQUAD REVIEW — post-auction (choose captain, confirm roster) AND the
          mid-season "My Squad" revisit (captain locked, XI still editable as
          the persisted default; see squadXI / D1 in context.md). Distinguished
          by whether a season is already underway. ── */}
      {phase === "squad" && (() => {
        const midSeason = standings.length > 0 && schedule.length > 0;
        return (
        <div className="screen">
          <HelpBanner text={midSeason
            ? "Your squad and default Playing XI. Editing the XI here changes the default for future matches — this match's tactics screen can still override it per game."
            : "Auction complete. Review your final squad, choose your season captain, and set your XI before the season."} />
          {/* 6.7: set the captain for the ENTIRE season here (post-auction). Once
              set it is locked — D2 / the tactics screen both depend on the
              captain never changing mid-season, so re-selection is disabled. */}
          {(() => {
            const pickFrom = (squadXI.length ? squadXI.map(id => mySquad.find(p => p.id === id)).filter(Boolean) : [...mySquad].sort((a,b)=>b.rating-a.rating).slice(0,11));
            const capName = mySquad.find(p => p.id === seasonCaptain)?.name;
            const captainLocked = !!seasonCaptain;
            return (
              <div className="card" style={{ margin: '0 0 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div className="label" style={{ color: 'var(--gold)' }}>👑 Season Captain</div>
                  <div style={{ fontSize: 12, color: seasonCaptain ? 'var(--brand)' : 'var(--text3)', fontWeight: 700 }}>
                    {capName ? `Captain: ${capName}${captainLocked ? ' (locked for the season)' : ''}` : 'Not selected'}
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {pickFrom.map(p => {
                    const on = seasonCaptain === p.id;
                    return (
                      <button key={p.id}
                        onClick={captainLocked ? undefined : () => setSeasonCaptain(p.id)}
                        disabled={captainLocked && !on}
                        title={captainLocked ? 'Captain is locked for the season' : undefined}
                        style={{ padding: '7px 12px', borderRadius: 8, cursor: captainLocked ? 'default' : 'pointer', fontSize: 12, fontWeight: 700,
                          background: on ? 'var(--gold)' : 'var(--surface2)', color: on ? '#000' : 'var(--text2)',
                          border: `1px solid ${on ? 'var(--gold)' : 'var(--border)'}`, opacity: captainLocked && !on ? 0.4 : 1 }}>
                        {on ? '👑 ' : ''}{p.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}
          <SquadDashboard squad={mySquad} team={myTeam} purse={purseRegistry[myTeam]}
            onProceed={midSeason ? () => setPhase("season") : initSeason}
            proceedLabel={midSeason ? "← Back to Season" : undefined}
            showWeaknesses
            xi={squadXI} onXIChange={setSquadXI} brand={TEAM_META[myTeam]?.color} />
        </div>
        );
      })()}

      {/* ── SEASON DASHBOARD ── */}
      {phase === "season" && (
        <div className="screen">
          <HelpBanner text="Your IPL 2027 campaign. Play matches in sequence. Top 4 qualify for playoffs. Monitor player fatigue between matches." />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28, flexWrap: "wrap", gap: 16 }}>
            <div>
<div className="display" style={{ fontSize: 44, fontWeight: 900, lineHeight: 1 }}>IPL {seasonYear}</div>              <div style={{ fontSize: 14, color: "var(--text3)", marginTop: 4, fontWeight: 600 }}>
                {myTeam} · {myStanding?.played || 0}/14 matches played
                {myStanding?.played > 0 && ` · #${leaguePos} in standings`}
              </div>
            </div>
            {nextMatch ? (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                  className="btn btn-primary"
                  style={{ height: 54, fontSize: 16, padding: "0 28px", gap: 10, boxShadow: `0 0 20px ${TEAM_META[nextMatch.opponent]?.color || "var(--brand)"}40` }}
                  onClick={handlePlayNextMatch}
                >
                  🏏 PLAY MATCH {nextMatch.id}
                </button>
                {/* Once you leave the post-auction squad screen it was previously
                    a dead end — no way to check fatigue/form or edit the XI
                    default between matches. This reopens the same, already-
                    tested SquadDashboard in place. */}
                <button
                  className="btn btn-secondary"
                  style={{ height: 54, fontSize: 14, padding: "0 18px" }}
                  onClick={() => setPhase("squad")}
                >
                  👤 MY SQUAD
                </button>
                <button
                  className="btn btn-secondary"
                  style={{ height: 54, fontSize: 14, padding: "0 18px" }}
                  onClick={handleSimulateSeason}
                >
                  ⏭ SIM TO PLAYOFFS
                </button>
              </div>
            ) : (
              <button
                className="btn btn-primary"
                style={{ height: 54, fontSize: 16, padding: "0 28px", gap: 10, backgroundColor: "var(--gold)", color: "#000" }}
                onClick={() => {
                  const sorted = [...standings].sort((a, b) => b.pts - a.pts || (b.nrr || 0) - (a.nrr || 0));
                  const top4 = sorted.slice(0, 4).map(r => r.team);
                  if (top4.includes(myTeam)) {
                    const bracket = buildPlayoffBracket(top4);
                    setPlayoffData(bracket);
                    setPhase("playoffs");
                  } else {
                    setEliminationRound('league');
                    setShowElimination(true);
                  }
                }}
              >
                🏆 ENTER PLAYOFFS →
              </button>
            )}
          </div>

          {/* Stats + next fixture row */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
            {/* My standings snapshot */}
            <div className="card" style={{ margin: 0 }}>
              <div className="label" style={{ marginBottom: 12 }}>Your Campaign</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
                {[
                  { label: "Position", value: myStanding?.played ? `#${leaguePos}` : "—", color: leaguePos <= 4 ? "var(--brand)" : "var(--text)" },
                  { label: "Points",   value: myStanding?.pts   ?? 0,              color: "var(--gold)" },
                  { label: "W / L",    value: `${myStanding?.won ?? 0}/${myStanding?.lost ?? 0}`, color: "var(--text)" },
                  { label: "NRR",      value: `${(myStanding?.nrr ?? 0) >= 0 ? "+" : ""}${(myStanding?.nrr ?? 0).toFixed(3)}`, color: (myStanding?.nrr ?? 0) >= 0 ? "var(--brand)" : "var(--red)" },
                ].map(({ label, value, color }) => (
                  <div key={label} style={{ textAlign: "center", padding: "10px 4px", background: "var(--surface2)", borderRadius: 10 }}>
                    <div className="label" style={{ fontSize: 9, marginBottom: 4 }}>{label}</div>
                    <div className="mono display" style={{ fontSize: 28, fontWeight: 900, color, lineHeight: 1 }}>{value}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Next fixture card */}
            {nextMatch ? (
              <div
                className="card"
                style={{ margin: 0, background: `linear-gradient(135deg, ${TEAM_META[nextMatch.opponent]?.color}12 0%, transparent 55%)`, borderColor: `${TEAM_META[nextMatch.opponent]?.color}50` }}
              >
                <div className="label" style={{ marginBottom: 12 }}>Next Fixture — Match {nextMatch.id}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 14 }}>
                  <img src={TEAM_META[myTeam]?.logo} alt={myTeam} style={{ width: 52, height: 52, objectFit: "contain", filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.5))" }} onError={e => { e.target.style.display = "none"; }} />
                  <div className="display" style={{ fontSize: 22, color: "var(--text3)" }}>VS</div>
                  <img src={TEAM_META[nextMatch.opponent]?.logo} alt={nextMatch.opponent} style={{ width: 52, height: 52, objectFit: "contain", filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.5))" }} onError={e => { e.target.style.display = "none"; }} />
                  <div>
                    <div className="display" style={{ fontSize: 26, fontWeight: 900, color: TEAM_META[nextMatch.opponent]?.color }}>{TEAM_META[nextMatch.opponent]?.name || nextMatch.opponent}</div>
                    <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 2 }}>{nextMatch.venue?.name || "Venue TBD"}</div>
                  </div>
                </div>
                <button className="btn btn-primary btn-full" style={{ height: 46 }} onClick={handlePlayNextMatch}>
                  🏏 PLAY THIS MATCH
                </button>
              </div>
            ) : (
              <div className="card" style={{ margin: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 40 }}>🏆</div>
                  <div className="display" style={{ fontSize: 28, color: "var(--gold)", marginTop: 8 }}>All 14 matches played</div>
                </div>
              </div>
            )}
          </div>

          {/* Points table */}
          <PointsTableUI standings={standings.length ? standings : Object.keys(TEAM_META).map(t => ({ team: t, played: 0, won: 0, lost: 0, pts: 0, nrr: 0 }))} myTeam={myTeam} />

          {/* Schedule list */}
          <div className="card" style={{ marginTop: 8 }}>
            <div className="display" style={{ fontSize: 20, marginBottom: 16 }}>Season Schedule</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              {schedule.map(m => {
                const oppColor = TEAM_META[m.opponent]?.color || "var(--border)";
                const isNext   = !m.result && m.id === nextMatch?.id;
                return (
                  <div
                    key={m.id}
                    style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 10, background: isNext ? "var(--brand-dim)" : "transparent", border: `1px solid ${m.result === "won" ? "var(--brand)" : m.result === "lost" ? "var(--red)" : isNext ? "var(--brand)" : "var(--border2)"}`, transition: "background 0.2s" }}
                  >
                    <span className="mono" style={{ color: "var(--text3)", fontSize: 11, width: 28, flexShrink: 0 }}>M{m.id}</span>
                    <img src={TEAM_META[m.opponent]?.logo} alt={m.opponent} style={{ width: 24, height: 24, objectFit: "contain", flexShrink: 0 }} onError={e => { e.target.style.display = "none"; }} />
                    <span style={{ fontWeight: 700, flex: 1, fontSize: 13 }}>vs {m.opponent}</span>
                    <span style={{ fontSize: 11, color: "var(--text3)" }}>{m.venue?.city || ""}</span>
                    {m.result ? (
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span className="mono" style={{ fontSize: 11, color: "var(--text3)" }}>{m.scoreDisplay}</span>
                        <span className="mono" style={{ fontSize: 11, fontWeight: 800, color: m.result === "won" ? "var(--brand)" : "var(--red)" }}>{m.result.toUpperCase()}</span>
                      </div>
                    ) : (
                      <span style={{ fontSize: 10, fontWeight: 700, color: isNext ? "var(--brand)" : "var(--text3)", textTransform: "uppercase" }}>{isNext ? "▶ Next" : "Upcoming"}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── MATCHDAY TACTICS ── */}
      {phase === "tactics" && (
        <div className="screen" style={{ maxWidth: "1400px" }}>
          <HelpBanner text="Set your Playing XI, batting order and captain, then the toss. In-match bowling changes are automatic — check Threat Coverage to see whether this XI answers the opposition's known threats before you confirm." />
          <div style={{ marginBottom: 20 }}>
            <div className="display" style={{ fontSize: 36, fontWeight: 900 }}>MATCH DAY {currentMatch?.id}</div>
            <div style={{ fontSize: 14, color: "var(--text3)", marginTop: 4 }}>
              vs <strong style={{ color: oppColor }}>{TEAM_META[currentMatch?.opponent]?.name || currentMatch?.opponent}</strong>
              {currentMatch?.venue && ` · ${currentMatch.venue.name}`}
            </div>
          </div>
          <MatchdayTacticsUI
            squad={mySquad}
            tactics={matchTactics}
            opponent={currentMatch?.opponent}
            oppSquad={currentMatch?.opponent ? (allSquads[currentMatch.opponent] || []) : []}
            venue={currentMatch?.venue}
            conditions={matchConditions}
            onTacticsChange={setMatchTactics}
            onConfirm={handleTacticsConfirm}
            seasonCaptain={seasonCaptain}
            onSetCaptain={setSeasonCaptain}
          />
        </div>
      )}

      {/* ── LIVE MATCH (BALL-BY-BALL VISUALIZER) ── */}
      {phase === "live_match" && liveInnings && (
        <div className="screen" style={{ maxWidth: "1400px" }}>
          <div style={{ marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div className="display" style={{ fontSize: 32, fontWeight: 900 }}>
                {liveInningsNum === 1 ? (pausedMatchData?.userBatsFirst ? myTeam : currentMatch?.opponent) : (pausedMatchData?.userBatsFirst ? currentMatch?.opponent : myTeam)} INNINGS
              </div>
              <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 4 }}>{pausedMatchData?.tossDetails}</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <img src={TEAM_META[myTeam]?.logo} alt="" style={{ width: 36, height: 36, objectFit: "contain" }} onError={e => { e.target.style.display = "none"; }} />
              <span className="display" style={{ fontSize: 18, color: "var(--text3)" }}>vs</span>
              <img src={TEAM_META[currentMatch?.opponent]?.logo} alt="" style={{ width: 36, height: 36, objectFit: "contain" }} onError={e => { e.target.style.display = "none"; }} />
            </div>
          </div>
          <BallByBallVisualizer
            innings={liveInnings}
            inningsNum={liveInningsNum}
            target={liveInningsNum === 2 ? pausedMatchData?.inn1Target : null}
            myTeam={myTeam}
            opponent={currentMatch?.opponent}
            battingTeamColor={
              liveInningsNum === 1
                ? (pausedMatchData?.userBatsFirst ? TEAM_META[myTeam]?.color : TEAM_META[currentMatch?.opponent]?.color)
                : (pausedMatchData?.userBatsFirst ? TEAM_META[currentMatch?.opponent]?.color : TEAM_META[myTeam]?.color)
            }
            bowlingTeamColor={
              liveInningsNum === 1
                ? (pausedMatchData?.userBatsFirst ? TEAM_META[currentMatch?.opponent]?.color : TEAM_META[myTeam]?.color)
                : (pausedMatchData?.userBatsFirst ? TEAM_META[myTeam]?.color : TEAM_META[currentMatch?.opponent]?.color)
            }
            onContinue={handleLiveMatchContinue}
            onTimeout={liveInningsNum === 1 && !timeoutUsed ? () => { setTimeoutMode("mid_innings"); setShowTimeoutModal(true); } : null}
            timeoutUsed={timeoutUsed}
          />
          <TimeoutModal
            isOpen={showTimeoutModal}
            mode={timeoutMode}
            conditions={matchConditions}
            mySquad={mySquad}
            oppSquad={currentMatch?.opponent ? (allSquads[currentMatch.opponent] || []) : []}
            matchTactics={matchTactics}
            pausedState={pausedMatchData}
            onApply={handleApplyInsight}
            onChoice={choice => {
              // Mid-innings-1: innings 1 is already simulated — attack/defend has
              // no retroactive effect here, so just close. Between-innings handler
              // below proceeds correctly into innings 2.
              setShowTimeoutModal(false);
              if (choice) setTimeoutUsed(true);
            }}
          />
        </div>
      )}

      {/* ── BETWEEN INNINGS ── */}
      {phase === "between_innings" && pausedMatchData && (
        <div className="screen">
          <BetweenInningsScreen
            pausedState={pausedMatchData}
            myTeam={myTeam}
            onTimeout={() => { setTimeoutMode("between_innings"); setShowTimeoutModal(true); }}
            onResume={() => handleResumeMatch(null)}
            timeoutUsed={timeoutUsed}
          />
          <TimeoutModal
            isOpen={showTimeoutModal}
            mode={timeoutMode}
            conditions={matchConditions}
            mySquad={mySquad}
            oppSquad={currentMatch?.opponent ? (allSquads[currentMatch.opponent] || []) : []}
            matchTactics={matchTactics}
            pausedState={pausedMatchData}
            onApply={handleApplyInsight}
            onChoice={choice => handleResumeMatch(choice)}
          />
        </div>
      )}

      {/* ── POST-MATCH RESULT ── */}
      {phase === "post_match" && matchScorecard && (
        <div className="screen">
          <MatchResultUI
            result={matchScorecard}
            myTeam={myTeam}
            opponent={currentMatch?.opponent}
            onContinue={handleMatchComplete}
          />
        </div>
      )}

      {/* ── PLAYOFFS ── */}
      {phase === "playoffs" && playoffData && (
        <div className="screen">
          <PlayoffBracketUI
            playoffData={playoffData}
            myTeam={myTeam}
            standings={standings}
            onSimulateNext={handlePlayoffSimNext}
            onSimulateAll={handlePlayoffSimAll}
          />
        </div>
      )}

      {/* ── TROPHY / SEASON SUMMARY ── */}
      {phase === "trophy" && (
        <div className="screen">
          <TrophyScreen
            champion={playoffData?.champion}
            myTeam={myTeam}
            seasonYear={seasonYear}
            standings={standings}
            seasonInsights={seasonInsights}
            matchResults={matchResults}
            onNextSeason={handleNextSeason}
          />
        </div>
      )}

      {/* ── GLOBAL OVERLAYS ── */}

      {/* Season transition animation */}
      {showTransition && (
        <SeasonTransitionOverlay
          year={transitionYear}
          winnerTeam={playoffData?.champion}
          onComplete={() => {
            setShowTransition(false);
            // After transition: go to season or preauction
            if (phase === "trophy" || showElimination) {
              doNextSeason();
            } else {
              setPhase("season");
            }
          }}
        />
      )}

      {/* Elimination popup */}
      {showElimination && (
        <EliminationPopup
          team={myTeam}
          seasonYear={seasonYear}
          round={eliminationRound}
          onContinue={() => {
            setShowElimination(false);
            handleNextSeason();
          }}
        />
      )}
    </div>
  );
}