# Bug Sprint — opened 2026-07-29

Findings from the first `npm run qa` sweep (156 automated checks across 8
suites) plus the manual pass that accompanied it, a second manual pass on
2026-07-29 auditing the Tactics screen and squad/roster navigability, a third
pass on 2026-07-30 auditing the tactics-automation rebuild (see `STATUS.md`
for that task's full Phase 0 audit), and a fourth round on 2026-07-30 from
direct user playtesting feedback (season simulation, threat coverage quality,
auction/UI polish).

**Fixed — round 1:** BUG-A … BUG-F (bottom of the file).
**Fixed — round 2 (2026-07-29, tactics/squad audit):** BUG-9, BUG-11.
**Fixed — round 4 (2026-07-30, playtest feedback):** BUG-13, BUG-14, BUG-15.
**Open:** BUG-1 … BUG-8, BUG-10, BUG-12.

Priority is by user impact × blast radius, not by effort.

## P1 — Tactics & squad navigation (round 2, 2026-07-29)

### BUG-9 · No way back to your squad or XI between matches
`src/App.jsx`

The post-auction `SquadDashboard` (fatigue/form meters, XI editor, per-player
strengths/weaknesses) was only ever mounted once, immediately after the
auction. The season dashboard — where a player spends most of a campaign,
across 14 matches — had no path back to it. Once match 1 kicked off, there was
no way to check a player's fatigue or rework the batting order until the next
season's auction. The report described this as "no ... my squad or playing
xi."

**Fixed:** a **👤 MY SQUAD** button on the season dashboard reopens the same,
already-tested `SquadDashboard` in place, with an XI editor still wired to the
persisted `squadXI` default (per D1/Q6 — match-day tactics remain a per-match
override on top of it, unaffected). Two things had to be guarded so the reused
screen didn't misbehave mid-season:
- The captain button grid on that screen had **no lock guard at all** — a
  second visit could have silently violated the D2 "captain set once,
  never replaced" rule. Now disabled once `seasonCaptain` is set.
- The roster-validity gate on the confirm button (`kept.length < 11 ...`) only
  applies to the original post-auction confirm; the mid-season revisit gets a
  `← Back to Season` label and skips it, since the squad was already validated.

**Not fixed — needs a design decision, scoped as BUG-10 below:** browsing
*other* teams' rosters, and any concept of "pool structure" once the auction
has ended.

### BUG-10 · No way to browse other franchises' rosters mid-season (open question)
The only opposition visibility is the read-only sidebar on the tactics screen,
scoped to that match's specific opponent only — there is no standings-linked
"view their squad" for any other team, and nothing corresponding to "pool
structure" once the auction pool has been consumed into 10 squads.

This needs a design decision before building, per context.md PART 2's
audit-first rule — open questions:
- Read-only full roster (reuse `SquadDashboard`) or a lighter card list?
- Reachable from every row of `PointsTableUI`, or only for the next opponent?
- Does "pool structure" mean something distinct from "other teams' squads" —
  e.g. a post-auction summary of which set each player was bought from? If so,
  that data (`setCategory`) is discarded after the auction phase ends and
  would need to be persisted onto the player record to survive into the season.

### BUG-11 · The Tactics screen had drifted from the actual design
`src/MatchComponents.jsx`, `src/App.jsx`

Three concrete symptoms under the user's "tactics is outdated" report, all
confirmed by grep and a live playthrough before fixing:

1. **"Designated Target Bowler" was a dead field.** `targetBowler` was
   captured into the tactics object on every confirm, but
   `grep -n "targetBowler" src/MatchEngine.js src/App.jsx` returns nothing —
   nothing downstream ever read it. It predates `MatchupPlanner` /
   `matchupTargets`, which does the same job for real (confirmed wired via
   `tactics?.matchupTargets?.find` in `resolveBall`, per the PART 4 marker).
   Removed the field, its state, and its UI card entirely.
2. **The captain was shown in three places on one screen**, for a value that's
   immutable once set (D2): the gold © badge + "Captain ✓" pill in the Playing
   XI panel (correct, and the actual source of truth), plus a full duplicate
   "SEASON CAPTAIN" card in the middle column repeating the same name. The
   duplicate card now only renders while no captain is set yet (the one case
   it's actually needed, since roster confirmation doesn't require a captain
   pick — see BUG-9's lock-guard fix for the same gap on the squad screen).
3. **The instructional help banner described a removed feature.** It read
   *"Tactical preset affects the simulation — Aggressive pushes for
   boundaries..., Defensive locks down..., Balanced adapts..."* — but
   context.md PART 7.4 records gameplan presets as **"PERMANENTLY REMOVED...
   do not reintroduce."** No preset control exists anywhere on the screen;
   the banner was describing a UI that hasn't existed for a while. Rewritten
   to describe what's actually there — XI, toss, and the matchup system.

All three verified live end-to-end (mobile + desktop) after the fix: XI
selection → toss → match sim still completes with `targetBowler` gone from the
tactics object.

## P1 — tactics automation (round 3, 2026-07-30)

Per a separate, detailed spec: the tactics screen's manual per-over bowler
assignment was replaced with automated in-match bowling changes (full audit
in `STATUS.md`). One genuine game-balance side effect surfaced by the QA
gate, not fixed in that pass:

### BUG-12 · Automated bowling made scores drop and BUG-3's imbalance worse
`src/EngineUtils.js` → `selectAutoBowler`

Not a crash or logic bug — a real, measurable, explainable consequence of
what was built. Over 320 seeded innings:

| Metric | Before | After |
|---|---|---|
| Mean innings total | ~150s | **129.78** (target 140–200) |
| 5th-percentile total | — | **52** (target 70–145) |
| CSK vs MI win rate (BUG-3) | 13% | **8%** (target 15–85%) |

`selectAutoBowler` finds the striker's single biggest metric weakness and
brings on the bowler who best exploits it, at 72–92% reliability
(`CAPTAIN_ACCURACY`), for **both sides, every over** — not an occasional
manual instruction like the old system, which only nudged probabilities for
one user-picked batter when explicitly set. This compounds with
`resolveDelivery`'s existing per-ball metric duel (already picks the
bowler's best weapon for the phase), so the worst-defence-vs-best-weapon
pairing now happens far more consistently than before.

- **Guarded by** `05-ENGINE/mean-innings-total`,
  `05-ENGINE/p05-innings-total` (both new, baselined) and
  `05-ENGINE/win-rate-not-degenerate` (pre-existing BUG-3 baseline, number
  updated).
- **Same root cause as BUG-3** — the engine needs more per-ball/per-match
  variance to absorb a tactical edge this reliable. **Fix direction:** widen
  variance elsewhere (`rollFormFactor` spread, bowler confidence swings), not
  by weakening `selectAutoBowler`'s matchup accuracy — accurate matchup
  exploitation is the feature that was asked for; the fix belongs in the
  same place as BUG-3's.

## P0 — season simulation broken (round 4, 2026-07-30)

### BUG-13 · The season ended after match 1, every time
`src/App.jsx` → `handleMatchComplete`

`handleMatchComplete` called `simulateLeagueStageBackplane` on every unplayed
fixture after **every single match** — including the user's own remaining 13
fixtures, since `schedule` only ever holds the user's fixtures (there is no
separate AI-vs-AI schedule in this data model). That function unconditionally
force-pads every team's `played` to 14 (its "gap" padding block runs on every
call, no guard). Net effect: after playing match 1, the entire rest of the
season was instantly randomly resolved and the app moved straight to
playoffs/elimination. The points table looked "frozen/broken" because the
season was, in fact, already over — reported as "points are not being
recorded after win or loss and table is not updating. No season simulation."

**Fixed:** removed the call entirely from `handleMatchComplete`. Only the
match actually played now updates standings. `simulateLeagueStageBackplane`
is still correctly used by the explicit "SIM TO PLAYOFFS" skip-ahead
(`handleSimulateSeason`), which is the only place it was ever meant to run.
Verified live: after 1 match, only that match resolved (1 played, correct
opponent updated, all other teams at 0 played); "SIM TO PLAYOFFS" still
correctly resolves the remaining 13 and reaches playoffs.

### BUG-14 · Threat Coverage was noisy and misleading
`src/EngineUtils.js` → `getSquadCoverage`

Three compounding issues, all from the same root cause: coverage was computed
with no notion of *when* a threat matters or that a bowler is a scarce
resource. Reported as "everything is countered by Bhuvi... why would Brevis
care about swing in the PP coz he's number 5."

1. Scanned the opponent's entire ~25-man squad, not their actual top 11 —
   bench players who'd never play generated threats.
2. No batting-position awareness — a death-over trait on a top-order player
   (or a powerplay trait on a death-order batter) was shown as if equally
   real, regardless of when that player would actually face the bowling.
3. Each threat was scored independently ("does *any* XI player have the
   counter trait"), so one genuinely multi-skilled bowler (Bhuvneshwar Kumar
   — real `SWING_PRODIGY` + `YORKER_MACHINIST`) looked like the answer to
   everything, with no signal that he can't bowl the powerplay and the death
   in the same match.

**Fixed** (see `getSquadCoverage`'s doc comment in `EngineUtils.js` for full
detail): threats now scoped to the opponent's actual array-order top 11
(matching what `simulateFullMatch` really simulates, not the rating-sorted
sidebar list); each `TRAIT_COUNTERS` entry tagged with an inherent phase
(`PP_EXPLOSIVE`→powerplay, `ANCHOR`→middle, `DEATH_FINISHER`/
`CAMEO_SPECIALIST`→death) and dropped when implausible for a batter's
position band; a new `stretched` list flags when the same XI player is the
only counter for threats in two different real phases, without adding a
manual phase-assignment control (the user explicitly chose to keep bowling
selection fully automatic and only surface the tension).

Also added, from the same feedback:
- `getBowlingMixSummary` — spin/pace count and average quality in the XI,
  a squad-level question separate from per-threat coverage.
- `getPitchGuidance` — reuses `VENUES`' existing `paceMod`/`spinMod`/
  `parScore` to label the pitch and flag when the XI's batter/bowler split
  doesn't suit it (e.g. too few batters for a flat, high-scoring ground).
- `SPIN_BASH`/`PACE_BASH` threats (no specific-player counter exists — the
  advice is "avoid bowling that type") now surface when the venue actually
  amplifies them (`spinMod`/`paceMod` > 1.05), instead of being silently
  dropped always.

Verified live and via targeted unit tests: a PP-tagged trait at batting
position 8 (tail) is correctly dropped (0 threats), the same trait at
position 1 (opener) is correctly kept; a bowler with both `SWING_PRODIGY` and
`YORKER_MACHINIST` correctly triggers the stretched-thin warning
("countered for threats in both powerplay and death"); swapping that bowler
out live dropped the count from "4 covered · 2 exposed" to "5 covered · 1
exposed" and cleared the warning — the panel is genuinely reactive to XI
changes, not just re-rendering stale text. A real RCB-vs-CSK matchup at
Chinnaswamy (spinMod 1.1) correctly surfaced the venue-amplified
`SPIN_BASH` note for Dewald Brevis.

### BUG-15 · Auction/UI polish
`src/App.jsx`, `src/AuctionComponents.jsx`, `src/SharedComponents.jsx`

Three small, independent fixes from the same feedback pass:
- **Background too dark** — `--bg` `#0a0c10` → `#151a21`, `--surface`
  correspondingly lightened.
- **Auction pool progress unclear** — the set/remaining indicator was 10px
  muted grey text; now a prominent brand-colored bar showing both "N left in
  this set" and "N left in the auction" (previously only showed the auction
  total, not per-set progress).
- **Points table "could be sleeker"** — added a Losses column, rank badges,
  and a clear dashed "PLAYOFF LINE" divider between rank 4 and 5, replacing
  the small per-row "Q" tag.

---

## P0 — data-destroying

### BUG-1 · The data pipeline would wipe every metric and 2026 stat
`scripts/Data_js_generation.py:779`

The generator still emits the pre-A3/A4 constructor:

```python
f.write("function P(id,name,role,salary,overseas,setCat,rating,traits,basePrice,projectedSalary){\n")
```

`src/Data.js` currently has **five more fields**: `metrics`, `ipl26Runs`,
`ipl26Wkts`, `ipl26Mat`, plus the derived `fileKey`. Running the pipeline today
silently destroys all of them — every player loses their metrics (recreating the
A4 catastrophe), every 2026 stat line, and every headshot link.

`scripts/update_data_js.py` has the same drift, already flagged in context.md
A4's follow-up note but never fixed.

- **Guarded by** `00-SOURCE/pipeline-signature` (baselined — the check exists
  precisely so nobody runs the pipeline unaware).
- **Fix:** update `fmt_player` and the P() emitter in both scripts to the
  current signature, then regenerate into a scratch file and diff against the
  live `Data.js` before overwriting anything.
- **Until then:** do not run `Data_js_generation.py` or `update_data_js.py`.

---

## P1 — visible in normal play

### BUG-2 · Six squad players have no headshot
`RS Ghosh · RS Sharma · DV Malewar · Y Prithvi Raj · J Edwards · MD Choudhary`

They render the placeholder silhouette on every screen.

There are 28 orphaned images in `public/players/` that belong to no player, and
some look related — `danish-malewar.png` vs `DV Malewar`,
`mukul-choudhary.png` vs `MD Choudhary`. **These have not been confirmed to be
the same people.** Per context.md §1.6, do not map them on a hunch; verify each
against the team HTML before renaming.

- **Guarded by** `02-ASSETS/headshot-present-squad` (baselined).
- Also worth reclaiming: 28 orphan images are dead weight in the APK.

### BUG-3 · Squad rating decides matches; tactics can't matter
`src/MatchEngine.js`

Over 160 seeded simulations on a neutral pitch:

| Fixture | Result |
|---|---|
| MI (82.2 avg) vs KKR (76.3 avg) | MI wins **94%** |
| CSK vs MI | CSK wins **13%** |

A 6-point average-rating gap producing a 94% win rate is close to
deterministic. Real IPL sides in that band land around 60–70%.

This matters beyond realism: **it invalidates the PART 9 tactics design.** If
squad quality decides 94% of matches before a ball is bowled, no phase plan or
matchup call can move the outcome enough for the player to feel it. The same
harness confirms the matchup edge is currently a 0–5pp swing — correctly
bounded per PART 9.5, but invisible against a 94% baseline.

- **Guarded by** `05-ENGINE/squad-quality-matters` and
  `05-ENGINE/win-rate-not-degenerate` (both baselined).
- **Fix direction:** widen per-match variance (`rollFormFactor`, the duel's
  random term) rather than weakening the metric duel — the duel is what makes
  players feel different. Re-run `npm run qa -- --only 05` to tune; the target
  band is encoded in the check.

### BUG-4 · 141 of 202 bowlers have no spin-vs-pace signal
`src/EngineUtils.js` → `isSpinBowler`

47 bowlers have no bowling metrics at all; another 94 have flat archetype
profiles (every metric identical). All 141 default to **pace**, so the C9
Capped Spinners set is badly under-populated while genuine spinners — Akeal
Hosein, Sai Kishore, Harpreet Brar, Shahbaz Ahamad, Anukul Roy, Vipraj Nigam,
Theekshana, Mujeeb — sit in Fast Bowlers.

Measured against 44 known bowlers the current rule scores **35/44**, with zero
false-spin errors (the previous trait-based rule misfiled four pacers *as*
spinners, so this is already a net improvement).

The ceiling is a data problem: `Data.js` has no `bowlStyle` field. `isSpinBowler`
already reads `player.bowlStyle` first, so the pipeline can fix this without
touching the set logic.

- **Guarded by** `03-METRICS/bowl-style-signal` (WARN — does not block).
- Ties into the already-planned "scrape batHand/bowlStyle for ~250" work.

---

## P2 — polish

### BUG-5 · Sub-40px tap targets on mobile
- Home `🏠` — 34×34px (every screen)
- Back `←` — 25–28×34px
- `RELEASE` on squad cards — 313×**28**px

Below the practical thumb minimum, and the back/home pair sit adjacent so
mis-taps are likely. **Guarded by** `07-UI/tap-targets-*` (WARN).

### BUG-6 · 37 free agents have no tactics profile
Their cards render with no strength/weakness line — visibly emptier than squad
players' cards during the auction, which is exactly when the player is deciding
whether to bid. Re-run `node scripts/gen_tactics.mjs` after adding them.
**Guarded by** `06-TACTICS/pool-coverage` (WARN).

### BUG-7 · No free agent has metrics (0/37)
So every pool player falls back to bracket defaults in the match engine and
shows "Limited data" badges. **Guarded by** `03-METRICS/metrics-coverage-pool`
(WARN).

### BUG-8 · `Home` uses a blocking `window.confirm()`
`src/App.jsx:929` — freezes the renderer under automation and is a poor mobile
pattern. Replace with an in-app modal. (Previously noted, still present.)

---

## Fixed during this sprint

### BUG-A · The pre-auction "Enter Auction" button was effectively unreachable
`src/App.jsx` — the button sat at y≈13,338 on a 13,478px page: **16 full
viewports** of scrolling past 25 player cards on mobile. Reported as "there is
no go-ahead button".

Fixed with a `.sticky-cta` wrapper that pins the primary CTA to the bottom of
the viewport, applied to both the pre-auction and post-auction squad screens.
**Regression guard:** `07-UI/cta-reachable-*` fails if any primary CTA is more
than two viewports down and not pinned.

### BUG-B · Card hue reverted to role colours, and franchise logos never rendered
`src/SharedComponents.jsx` → `JerseyHeroCard`

`JerseyHeroCard` read `player.team`, but players in `SQUADS_BASE_DATA` carry no
`team` field. Two consequences from one missing value:

- `TEAM_META[player.team]?.color` fell through to `ROLE_COLORS`, so cards were
  green/purple/orange/red **by role** — silently undoing B1, which context.md
  marks 🔁 as already having regressed once.
- `TEAM_META[player.team]?.logo` was `undefined`, so every card rendered
  `<img src={undefined}>` — the franchise logo, one of the three things the
  Jersey-hero card is specified to show, was missing entirely.

Fixed by threading `team` from the owning screen. Verified live: 25 cards now
share one hue (RCB red, was four role colours) and 27 franchise logos render.

### BUG-C · `/logos/IPL.png` — 404 on the menu background
`src/App.jsx` — `public/logos/` does not exist; the directory is `TeamLogos/`.
The watermark never appeared, and an `onError` handler hid the failure.

### BUG-D · `placeholder.png` was missing entirely
The last link in the headshot fallback chain (§1.8) did not exist, so **every**
player without a headshot rendered a broken-image icon rather than degrading
gracefully. Added `scripts/make_placeholder.mjs`.

### BUG-E · `fileKey` generator broke every name with punctuation
`src/Data.js` → `P()` recomputed `fileKey` at runtime with
`replace(/[^a-z0-9]/g, '-')`, turning `"T. Natarajan"` into `t--natarajan`
(double dash) while the file on disk is `t-natarajan.png`.

Worse, it **overrode** the pipeline's `normalise_filekey()`, which had produced
the correct key all along — two competing implementations, and the buggy one
won at runtime. Fixed by collapsing runs (`[^a-z0-9]+`). Recovered 3 headshots;
verified 0 regressions across all 287 players. `PlayerImg`'s fallback path had
the same bug and was fixed too.

### BUG-F · Spinners and pacers were misclassified
`src/EngineUtils.js` — the old test read `MYSTERY_WEAPON | CONTAINER |
SLOW_CUTTER` as "spin", but `SLOW_CUTTER` is a slower-ball *pace* variation and
`CONTAINER` is style-neutral. Mohsin Khan, Prince Yadav, Gurnoor Brar and Auqib
Nabi — all pacers — were being filed as spinners, while Jadeja, Washington
Sundar, Livingstone and Will Jacks were filed as pacers.

Replaced with a metrics-based test keyed on `turn` (the pipeline stamps
`turn: 1` on pacers; genuine spinners sit at 7+). The other spin metrics are
useless as discriminators — Bumrah has `googly_doosra_bowl: 8`. Remaining gap
is BUG-4.

---

## Sprint order

```
BUG-1  ── unblocks all future data work; do first, nothing else can regenerate data safely
BUG-3  ── unblocks the whole PART 9 tactics design; needs a design decision
BUG-4  ┐
BUG-7  ├─ same root cause: the data pipeline needs a bowlStyle field + metric coverage
BUG-2  ┘
BUG-6  ── one script re-run once the pool data is settled
BUG-5  ── independent, small
BUG-8  ── independent, small
BUG-10 ── independent; needs the open questions above answered before building
```

BUG-1 first: until the generator is fixed, any attempt to fix BUG-2/4/7 through
the pipeline destroys the metrics.
