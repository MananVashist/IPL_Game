// scripts/qa/checks/06-tactics.mjs — tactics_db.json coverage and integrity.
// This file feeds the card strength/weakness lines (JerseyHeroCard) and will
// feed the matchup screen, so a missing or malformed profile is user-visible.
import { Suite } from "../lib/harness.mjs";

// The 13 canonical triggers, LOCKED — see the tactics taxonomy decision.
const TRIGGERS = [
  "FOURTH_STUMP_PACE", "FULL_SWINGING_NEW_BALL", "HARD_LENGTH_PACE", "SPIN_CHOKE",
  "CRAMP_FOR_ROOM", "LEG_SPIN_TRAP", "WIDE_YORKERS",
  "DEFEND_AND_SURVIVE", "SEE_OFF_NEW_BALL", "MILK_DONT_SLOG",
  "DEFEND_MYSTERY_SPIN", "ATTACK_WHEN_WIDE", "TARGET_WEAK_PHASE",
];
const PROFILE_TYPES = ["SPECIFIC", "ARCHETYPE"];
const MIN_TEXT = 25;   // a one-word "strength" is not a scouting line

export const id = "06-TACTICS";
export const title = "tactics_db coverage & trigger taxonomy";

export async function run(ctx) {
  const s = new Suite(id, title);
  const { tacticsDb, players } = ctx;

  if (!tacticsDb) {
    s.fail("tactics-db-present", "src/data/tactics_db.json is missing — every card falls back to no strength/weakness text");
    return s;
  }
  s.ok("tactics-db-present", `${tacticsDb.length} profiles loaded`);

  const byId = new Map(tacticsDb.map(t => [t.playerId, t]));

  // ── Coverage ───────────────────────────────────────────────────────────────
  // A squad player without a profile renders a card with blank S/W text.
  const squadPlayers = players.filter(p => p.__team);
  const uncovered = squadPlayers.filter(p => !byId.has(p.id))
    .map(p => ({ name: p.name, why: `${p.__team} — no tactics profile, card S/W renders blank` }));
  s.expectNone("squad-coverage", uncovered,
    n => n ? `${n} squad player(s) have no tactics profile` : `all ${squadPlayers.length} squad players have a tactics profile`);

  const poolUncovered = players.filter(p => !p.__team && !byId.has(p.id))
    .map(p => ({ name: p.name, why: "no tactics profile" }));
  s.expectNone("pool-coverage", poolUncovered,
    n => n ? `${n} free agent(s) have no tactics profile` : "every free agent has a tactics profile",
    { soft: true });

  // ── Orphans ────────────────────────────────────────────────────────────────
  const known = new Set(players.map(p => p.id));
  const orphans = tacticsDb.filter(t => !known.has(t.playerId))
    .map(t => ({ name: t.name || t.playerId, why: `playerId "${t.playerId}" is not in Data.js` }));
  s.expectNone("no-orphan-profiles", orphans,
    n => n ? `${n} tactics profile(s) reference a player that no longer exists` : "no orphaned tactics profiles");

  // ── Schema ─────────────────────────────────────────────────────────────────
  const schema = [], badTrigger = [], thinText = [];
  for (const t of tacticsDb) {
    const who = t.name || t.playerId;
    if (!PROFILE_TYPES.includes(t.profileType))
      schema.push({ name: who, why: `profileType = "${t.profileType}"` });
    if (!t.strengths)  schema.push({ name: who, why: "no strengths text" });
    if (!t.weaknesses) schema.push({ name: who, why: "no weaknesses text" });
    if (t.strengths  && t.strengths.length  < MIN_TEXT) thinText.push({ name: who, why: `strengths only ${t.strengths.length} chars` });
    if (t.weaknesses && t.weaknesses.length < MIN_TEXT) thinText.push({ name: who, why: `weaknesses only ${t.weaknesses.length} chars` });

    const plan = t.oppositionPlan;
    if (!plan) { schema.push({ name: who, why: "no oppositionPlan" }); continue; }
    if (!TRIGGERS.includes(plan.engineTacticTrigger))
      badTrigger.push({ name: who, why: `trigger "${plan.engineTacticTrigger}" is not one of the 13 canonical triggers` });
    if (!plan.description) schema.push({ name: who, why: "oppositionPlan has no description" });
  }
  s.expectNone("profile-schema", schema, n => n ? `${n} schema problem(s)` : "every profile has type, strengths, weaknesses and an opposition plan");
  s.expectNone("canonical-triggers", badTrigger, n => n ? `${n} non-canonical trigger(s)` : `all triggers are among the ${TRIGGERS.length} canonical ones`);
  s.expectNone("text-quality", thinText, n => n ? `${n} profile(s) with suspiciously short S/W text` : "all scouting text is a real sentence", { soft: true });

  // ── Duplicate profiles ─────────────────────────────────────────────────────
  const seen = new Set(), dupes = [];
  for (const t of tacticsDb) {
    if (seen.has(t.playerId)) dupes.push({ name: t.name || t.playerId, why: "duplicate playerId in tactics_db" });
    seen.add(t.playerId);
  }
  s.expectNone("no-duplicate-profiles", dupes, n => n ? `${n} duplicate profile(s)` : "one profile per player");

  // ── Mix ────────────────────────────────────────────────────────────────────
  const specific = tacticsDb.filter(t => t.profileType === "SPECIFIC").length;
  s.ok("profile-mix", `${specific} hand-authored SPECIFIC, ${tacticsDb.length - specific} generated ARCHETYPE`);

  // Top-rated players deserve hand-authored profiles, not archetype filler.
  const topArchetype = [...players]
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))
    .slice(0, 40)
    .filter(p => byId.get(p.id)?.profileType === "ARCHETYPE")
    .map(p => ({ name: p.name, why: `rating ${p.rating} but only an ARCHETYPE profile` }));
  s.expectNone("top-players-specific", topArchetype,
    n => n ? `${n} of the top 40 players have generic archetype scouting text` : "every top-40 player has a hand-authored profile",
    { soft: true });

  return s;
}
