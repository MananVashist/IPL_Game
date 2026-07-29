# QA — run this before every push

```bash
npm run qa          # everything, including a real browser pass  (~90s)
npm run qa:fast     # skip the browser pass                      (~25s)
```

Exit code `0` means safe to push. Exit `1` means a **new** failure appeared —
one that is not recorded in `scripts/qa/baseline.json`.

```bash
npm run qa -- --only 05          # one suite (prefix match on the filename)
npm run qa -- --verbose          # also print the passing checks
npm run qa -- --update-baseline  # accept the current failures (then write down why)
```

---

## Why it is built this way

Three constraints shaped it, all from this project's own history:

1. **Fixes here regress silently.** context.md PART 4 keeps a list of "grep
   markers" precisely because fixes have been undone by stale files being
   reintroduced. Suite `00-SOURCE` runs that list automatically, because a
   manual grep checklist is the first thing to get skipped.
2. **The worst bugs are invisible.** The A4 bug put every player's metrics into
   `imageUrl`, so `metrics` was `null` for all 250 players — and the game still
   ran, because `getMetricSafe` filled in bracket defaults. Nothing looked
   broken; every player just played identically. Suite `03-METRICS` asserts
   coverage explicitly, because that class of bug cannot be caught by looking.
3. **A gate that is red on day one gets ignored by day three.** So known,
   understood failures live in a baseline with a written reason, and the gate
   blocks only on *new* ones.

---

## The suites

| Suite | What it protects | Example of what it catches |
|---|---|---|
| `00-SOURCE` | Regression markers, pipeline drift | A stale file reintroduced; the data generator drifting behind `Data.js` |
| `01-DATA` | Squads, roles, traits, purse | A franchise over the ₹130Cr cap; a player on two teams; an invalid role |
| `02-ASSETS` | Images, logos, asset paths | A headshot that 404s behind an `onError`; a hardcoded path to a file that does not exist |
| `03-METRICS` | The 15-metric system | The A4 null-metrics catastrophe; badges leaking the wrong role's metrics |
| `04-AUCTION` | C9 set structure, pricing | A set over the 10-player cap; marquee not being the top 12; a bare set code reaching the UI |
| `05-ENGINE` | Result & probability distributions | Scores drifting out of T20 range; a rigged toss; tactics deciding matches outright |
| `06-TACTICS` | `tactics_db` coverage | A squad player whose card renders blank scouting text; a non-canonical trigger |
| `07-UI` | Layout & mobile navigability | Horizontal overflow; an unreachable CTA; a broken image; sub-40px tap targets |

`07-UI` drives a real browser (Puppeteer, already a dependency) through
menu → franchise → pre-auction → auction at **375px, 768px and 1280px**, and on
each screen asserts: no horizontal scroll, every image actually loaded, no
failed requests, a clean console, buttons on-screen and thumb-sized, and the
primary CTA reachable without scrolling more than two viewports.

### Levels

- **FAIL** — blocks the push unless baselined.
- **WARN** — a known gap, usually missing source data. Reported, never blocks.
- **PASS** — the invariant held. Hidden unless `--verbose`.

---

## The baseline

`scripts/qa/baseline.json` records failures that are known and deliberately not
fixed yet. Each entry carries a reason and a sprint id:

```json
"05-ENGINE/squad-quality-matters": {
  "reason": "The strongest XI beats the weakest 94% of the time...",
  "sprint": "BUG-3",
  "added": "2026-07-29",
  "note": "Fix by widening per-match variance, not by weakening the metric duel."
}
```

It **ratchets**: when a baselined check starts passing, the next run tells you
to delete the entry. The baseline can only shrink unless someone consciously
adds to it.

Adding an entry is a decision, not a workaround. If you add one, write the real
reason — `--update-baseline` deliberately leaves a `TODO` in the note so an
unexplained entry is obvious in review.

---

## Adding a check

Each suite is a plain module exporting `id`, `title`, and `run(ctx)`:

```js
import { Suite } from "../lib/harness.mjs";

export const id = "08-THING";
export const title = "What this protects";

export async function run(ctx) {
  const s = new Suite(id, title);

  s.expectNone("no-orphans",
    ctx.players.filter(p => !p.role).map(p => ({ name: p.name, why: "no role" })),
    n => n ? `${n} player(s) without a role` : "every player has a role");

  s.expectRange("mean-rating", mean(ctx.players.map(p => p.rating)), 60, 85, "mean rating");
  return s;
}
```

Register it in the `SUITES` array in `scripts/qa/run.mjs`.

`ctx` gives you `players` (every player, tagged with `__team`), `squads`,
`freeAgents`, the live `Data` / `EngineUtils` / `MatchEngine` modules,
`sourceFiles` (every `src/*.js{,x}` as text), `tacticsDb`, and `exists()` /
`fileSize()` helpers.

**Write findings as data, not prose.** `expectNone` takes the offending records
and prints them, so a failure names the players or files involved instead of
just a count.

### Anything touching the match engine

Wrap it in `withSeededRandom(seed, fn)`. A probability check that flakes gets
disabled within a week; a seeded one is reproducible and can be debugged.

---

## Two things this cannot check

- **Whether the cricket data is *true*.** The harness verifies shape, range and
  internal consistency. It cannot tell you a player's real bowling style. Per
  context.md §1.6, missing data stays `null` — never invent it to make a check
  pass.
- **Whether the game is fun.** `05-ENGINE` asserts the numbers are plausible and
  that tactics tilt without deciding. It cannot judge feel.

---

## Suggested pre-push hook

Optional — `npm run qa` is quick enough to run by hand.

```bash
# .git/hooks/pre-push
#!/bin/sh
npm run qa || {
  echo "QA failed. Fix, or accept with: npm run qa -- --update-baseline"
  exit 1
}
```
