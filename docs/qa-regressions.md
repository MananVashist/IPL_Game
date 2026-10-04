# IPL Game regressions ledger

One row per failure that reached the owner, each with the guard that now fails if
it comes back. Started 2026-10-04, when this app became one of the JARVIS
organisation's two testing platforms (with Perfect World Cup XI) and gained a
ship gate: `node scripts/gate.mjs --ref <sha>` (lint, build, `npm run qa:fast`),
`--ui-only` (`npm run qa -- --only 07`, a real browser at 375/768/1280), and
`node scripts/ship.mjs` (gate, push `main`, wait until `/version.json` names the
commit).

**Rules.** A bug fix lands with its row and its guard in the same commit
(`pnpm project-lane` refuses a `kind: bug` change that adds neither). A guard is
a check under `scripts/qa/checks/` that fails without the fix — `QA.md` explains
the suites and the ratcheting baseline. `BUG_SPRINT.md` still holds the sprint's
open and fixed items; this table is for what escaped. Ask, for every row: which
stored data (`src/Data.js`, `tactics_db`, a saved game in `localStorage`) does the
fix leave wrong?

| # | What the owner saw | Root cause | Commit | Guard (file, command) |
|---|---|---|---|---|
| I1 | 2026-10-04, found while onboarding, before it reached the owner: `npm ci` refuses this repository — `package-lock.json` is missing `@emnapi/core@1.11.3` and `@emnapi/wasi-threads@1.2.3`. Vercel runs `npm install`, so deploys still build, but against a dependency tree the lockfile does not pin. | `package.json` moved without the lockfile being regenerated and committed. | open — IPL-5 | none yet: IPL-5 adds `npm ci --dry-run` to `scripts/gate.mjs` |
