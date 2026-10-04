// scripts/ship.mjs — the only sanctioned push: gate HEAD, push main, wait until production serves it.
//
//   node scripts/ship.mjs
//
// Vercel (project `ipl-game`) builds main into production on push, so the push
// IS the deploy. That is why this refuses rather than guesses: a dirty tree, a
// HEAD that is not main, a gate failure or a rejected push stop it before
// anything moves. "Shipped" means https://ipl-game-three.vercel.app/version.json
// names the pushed commit — a 200 alone is the previous build answering.
import { withWorktree, runGate, sh, ROOT } from "./gate.mjs";

const BRANCH = "main";
const VERSION_URL = "https://ipl-game-three.vercel.app/version.json";
const DEADLINE_MS = 10 * 60_000;

const die = msg => { console.log("ship: REFUSED — " + msg); process.exit(1); };
const git = (...a) => sh("git", a, ROOT);

const head = git("rev-parse", "HEAD").out.trim();
if (git("rev-parse", "--abbrev-ref", "HEAD").out.trim() !== BRANCH) die(`HEAD is not ${BRANCH}`);
if (git("status", "--porcelain", "--untracked-files=no").out.trim()) die("tracked files are modified; ship a commit, not a working tree");

console.log(`ship: gating ${head.slice(0, 7)}`);
if (!withWorktree(head, dir => runGate(dir, { checks: true, ui: true }))) die("the gate failed");

const push = git("push", "origin", `${BRANCH}:${BRANCH}`);
if (push.code !== 0) die("push rejected:\n" + push.out);
console.log(`ship: pushed ${head.slice(0, 7)} to origin/${BRANCH}; waiting for ${VERSION_URL}`);

const start = Date.now();
let served = null;
while (Date.now() - start < DEADLINE_MS) {
  try {
    const r = await fetch(`${VERSION_URL}?t=${Date.now()}`, { headers: { "cache-control": "no-cache" } });
    if (r.ok && (r.headers.get("content-type") || "").includes("json")) served = (await r.json()).commit ?? null;
  } catch { /* not up yet */ }
  if (served === head) {
    console.log(`ship: LIVE — production serves ${head.slice(0, 7)} after ${Math.round((Date.now() - start) / 1000)}s`);
    process.exit(0);
  }
  await new Promise(r => setTimeout(r, 10_000));
}
die(`production still serves ${served ? served.slice(0, 7) : "no version.json"} after ${DEADLINE_MS / 60_000} minutes — check the Vercel deployment`);
