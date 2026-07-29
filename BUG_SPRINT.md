# Bug Sprint — opened 2026-07-29

Findings from the first `npm run qa` sweep (156 automated checks across 8
suites) plus the manual pass that accompanied it.

**Already fixed in this sprint: BUG-A … BUG-F** (bottom of the file).
**Open: BUG-1 … BUG-8.**

Priority is by user impact × blast radius, not by effort.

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
```

BUG-1 first: until the generator is fixed, any attempt to fix BUG-2/4/7 through
the pipeline destroys the metrics.
