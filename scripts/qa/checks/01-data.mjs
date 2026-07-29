// scripts/qa/checks/01-data.mjs — squad, role, purse and trait integrity.
import { Suite } from "../lib/harness.mjs";

// context.md §1.3 — corrected 2026-07-07 (A1). 2027 cap is ₹130Cr for all modes.
const PURSE_CAP_2027 = 130;
const SQUAD_MIN = 18, SQUAD_MAX = 25;
const MAX_OVERSEAS_SQUAD = 8;

const VALID_ROLES = ["BAT", "BOWL", "AR", "WK"];

// context.md §1.2 — these were deleted long ago and must never come back.
const BANNED_FIELDS = ["subRole", "archetype", "personality"];

// context.md §1.2 — the 21 legacy traits. Data still carries them.
const VALID_TRAITS = [
  "RUN_MACHINE", "ANCHOR", "PP_EXPLOSIVE", "SPIN_BASH", "PACE_BASH",
  "DEATH_FINISHER", "SHORT_BALL_VULNERABLE", "SHORT_BALL_DOMINANT",
  "PINCH_HITTER", "STRIKE_ROTATOR", "CAMEO_SPECIALIST", "SWING_PRODIGY",
  "SHORT_BALL_SPECIALIST", "YORKER_MACHINIST", "SLOW_CUTTER_SPECIALIST",
  "MYSTERY_WEAPON", "LINE_AND_LENGTH", "STRIKE_BOWLER", "CONTAINER",
  "EXPENSIVE_DEATH", "PART_TIME_SNIPER",
];

export const id = "01-DATA";
export const title = "Squad, role & purse integrity";

export async function run(ctx) {
  const s = new Suite(id, title);
  const { players, squads, TEAM_META } = ctx;

  // ── Identity ───────────────────────────────────────────────────────────────
  const byId = new Map();
  const dupIds = [];
  for (const p of players) {
    if (byId.has(p.id)) dupIds.push({ name: p.name, why: `id "${p.id}" also used by ${byId.get(p.id).name}` });
    else byId.set(p.id, p);
  }
  s.expectNone("unique-ids", dupIds, n => n ? `${n} duplicate player id(s)` : `${players.length} player ids unique`);

  // context.md §1.2 — P() ids are STRINGS. Integer ids have broken scripts before.
  s.expectNone("string-ids",
    players.filter(p => typeof p.id !== "string").map(p => ({ name: p.name, why: `id is ${typeof p.id}` })),
    n => n ? `${n} player(s) with a non-string id` : "all player ids are strings");

  // The same human on two franchises at once.
  const byName = new Map();
  const dupNames = [];
  for (const p of players) {
    const prev = byName.get(p.name);
    if (prev && prev.__team && p.__team) {
      dupNames.push({ name: p.name, why: `on both ${prev.__team} and ${p.__team}` });
    } else if (!prev) byName.set(p.name, p);
  }
  s.expectNone("no-duplicate-players", dupNames,
    n => n ? `${n} player(s) appear on two franchises` : "no player is on two franchises");

  // ── Roles & fields ─────────────────────────────────────────────────────────
  s.expectNone("valid-roles",
    players.filter(p => !VALID_ROLES.includes(p.role)).map(p => ({ name: p.name, why: `role="${p.role}"` })),
    n => n ? `${n} player(s) with an invalid role` : `all roles are one of ${VALID_ROLES.join("/")}`);

  const banned = [];
  for (const p of players) {
    for (const f of BANNED_FIELDS) {
      if (p[f] !== undefined) banned.push({ name: p.name, why: `has banned field "${f}"` });
    }
  }
  s.expectNone("no-banned-fields", banned,
    n => n ? `${n} banned field(s) present` : `no ${BANNED_FIELDS.join("/")} fields (traits-only policy holds)`);

  // CLAUDE.md — getPersonality must be gone from the codebase entirely.
  const personalityHits = Object.entries(ctx.sourceFiles)
    .filter(([f]) => !/Data1|Engine\.js|Components\.jsx|ExtendedPlayerData|PlayerImageRegistry/.test(f))
    .filter(([, src]) => /getPersonality/.test(src))
    .map(([f]) => ({ label: f }));
  s.expectNone("no-getPersonality", personalityHits,
    n => n ? `getPersonality found in ${n} live file(s)` : "getPersonality absent from live files");

  // ── Numeric sanity ─────────────────────────────────────────────────────────
  const badNums = [];
  for (const p of players) {
    if (!Number.isFinite(p.rating) || p.rating < 1 || p.rating > 100)
      badNums.push({ name: p.name, why: `rating=${p.rating}` });
    if (!Number.isFinite(p.salary) || p.salary < 0)
      badNums.push({ name: p.name, why: `salary=${p.salary}` });
    if (!Number.isFinite(p.basePrice) || p.basePrice <= 0)
      badNums.push({ name: p.name, why: `basePrice=${p.basePrice}` });
  }
  s.expectNone("numeric-sanity", badNums,
    n => n ? `${n} player(s) with an out-of-range rating/salary/basePrice` : "ratings, salaries and base prices in range");

  // 2026 stats: injected by inject_2026_stats.py, null when genuinely absent (§1.6).
  const badStats = players.filter(p =>
    (p.ipl26Runs !== null && (!Number.isFinite(p.ipl26Runs) || p.ipl26Runs < 0 || p.ipl26Runs > 1200)) ||
    (p.ipl26Wkts !== null && (!Number.isFinite(p.ipl26Wkts) || p.ipl26Wkts < 0 || p.ipl26Wkts > 60)) ||
    (p.ipl26Mat  !== null && (!Number.isFinite(p.ipl26Mat)  || p.ipl26Mat  < 0 || p.ipl26Mat  > 20))
  ).map(p => ({ name: p.name, why: `runs=${p.ipl26Runs} wkts=${p.ipl26Wkts} mat=${p.ipl26Mat}` }));
  s.expectNone("ipl26-stats-sane", badStats,
    n => n ? `${n} player(s) with impossible 2026 stats` : "2026 stat lines are within possible ranges");

  // ── Traits ─────────────────────────────────────────────────────────────────
  const badTraits = [];
  for (const p of players) {
    for (const t of p.traits || []) {
      const m = /^(.*)_(\d)$/.exec(t);
      if (!m) { badTraits.push({ name: p.name, why: `malformed trait "${t}"` }); continue; }
      if (!VALID_TRAITS.includes(m[1])) badTraits.push({ name: p.name, why: `unknown trait "${m[1]}"` });
      const lvl = Number(m[2]);
      if (lvl < 1 || lvl > 5) badTraits.push({ name: p.name, why: `trait "${t}" level out of 1–5` });
    }
  }
  s.expectNone("trait-format", badTraits,
    n => n ? `${n} malformed/unknown trait(s)` : "all traits are KNOWN_NAME_1..5");

  // ── Squad composition ──────────────────────────────────────────────────────
  const sizeIssues = [], osIssues = [], wkIssues = [];
  for (const [team, list] of Object.entries(squads)) {
    if (list.length < SQUAD_MIN || list.length > SQUAD_MAX)
      sizeIssues.push({ name: team, why: `${list.length} players (need ${SQUAD_MIN}–${SQUAD_MAX})` });
    const os = list.filter(p => p.overseas).length;
    if (os > MAX_OVERSEAS_SQUAD) osIssues.push({ name: team, why: `${os} overseas (max ${MAX_OVERSEAS_SQUAD})` });
    if (!list.some(p => p.role === "WK")) wkIssues.push({ name: team, why: "no wicket-keeper" });
  }
  s.expectNone("squad-size", sizeIssues, n => n ? `${n} franchise(s) outside ${SQUAD_MIN}–${SQUAD_MAX}` : `all ${Object.keys(squads).length} squads are ${SQUAD_MIN}–${SQUAD_MAX} players`);
  s.expectNone("squad-overseas", osIssues, n => n ? `${n} franchise(s) over the overseas cap` : `no squad exceeds ${MAX_OVERSEAS_SQUAD} overseas`);
  s.expectNone("squad-keeper", wkIssues, n => n ? `${n} franchise(s) with no keeper` : "every squad has a wicket-keeper");

  // ── Purse legality (A1 — the recurring critical bug) ────────────────────────
  const negative = [];
  for (const [team, list] of Object.entries(squads)) {
    const spend = list.reduce((t, p) => t + (p.salary || 0), 0);
    const remaining = PURSE_CAP_2027 - spend;
    if (remaining < 0) negative.push({ name: team, why: `spend ₹${spend.toFixed(2)}Cr > cap ₹${PURSE_CAP_2027}Cr (₹${remaining.toFixed(2)}Cr)` });
  }
  s.expectNone("purse-never-negative", negative,
    n => n ? `${n} franchise(s) over the ₹${PURSE_CAP_2027}Cr cap` : `all 10 franchises are purse-legal at ₹${PURSE_CAP_2027}Cr`);

  // A1 guard: the cap in App.jsx must still be 130, not the old wrong 120.
  const app = ctx.sourceFiles["src/App.jsx"] || "";
  const capMatches = [...app.matchAll(/purse:\s*(\d+)/g)].map(m => Number(m[1]));
  const wrongCaps = capMatches.filter(v => v !== PURSE_CAP_2027).map(v => ({ label: `GAME_MODE_CONFIG purse: ${v}` }));
  s.expectNone("purse-cap-130", wrongCaps,
    n => n ? `${n} game mode(s) not on the ₹${PURSE_CAP_2027}Cr cap` : `all game modes use the ₹${PURSE_CAP_2027}Cr 2027 cap`);

  // ── Team metadata ──────────────────────────────────────────────────────────
  const metaIssues = [];
  for (const team of Object.keys(squads)) {
    const meta = TEAM_META?.[team];
    if (!meta) { metaIssues.push({ name: team, why: "no TEAM_META entry" }); continue; }
    if (!meta.color) metaIssues.push({ name: team, why: "no brand colour" });
    if (!meta.name)  metaIssues.push({ name: team, why: "no display name" });
  }
  s.expectNone("team-meta", metaIssues,
    n => n ? `${n} franchise metadata problem(s)` : "every franchise has name + brand colour");

  return s;
}
