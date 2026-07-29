// scripts/qa/run.mjs — the pre-push QA gate.
//
//   npm run qa            full sweep (data + logic + engine + browser UI)
//   npm run qa:fast       everything except the browser pass
//   npm run qa -- --only 05     run a single suite by id prefix
//   npm run qa -- --verbose     also print passing checks
//
// Exit code 0 = safe to push. Exit 1 = at least one FAIL.
import { spawn } from "node:child_process";
import { printSuite, printSummary } from "./lib/harness.mjs";
import { buildContext, ROOT } from "./lib/context.mjs";
import { loadBaseline, writeBaseline, classify } from "./lib/baseline.mjs";

const argv = process.argv.slice(2);
const flag = n => argv.includes(n);
const opt  = n => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };

const VERBOSE = flag("--verbose") || flag("-v");
const NO_UI   = flag("--no-ui");
const ONLY    = opt("--only");
const PORT    = Number(opt("--port") || 4173);

const SUITES = [
  { file: "./checks/00-source.mjs",  ui: false },
  { file: "./checks/01-data.mjs",    ui: false },
  { file: "./checks/02-assets.mjs",  ui: false },
  { file: "./checks/03-metrics.mjs", ui: false },
  { file: "./checks/04-auction.mjs", ui: false },
  { file: "./checks/05-engine.mjs",  ui: false },
  { file: "./checks/06-tactics.mjs", ui: false },
  { file: "./checks/07-ui.mjs",      ui: true  },
];

// ─── Preview server (only started when a UI suite will actually run) ──────────

async function startPreview(port) {
  const proc = spawn(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["vite", "preview", "--port", String(port), "--strictPort"],
    { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" },
  );
  let out = "";
  proc.stdout.on("data", d => { out += d; });
  proc.stderr.on("data", d => { out += d; });

  // Poll the port rather than scraping stdout — Vite wraps the URL in ANSI
  // colour codes, which makes stdout matching brittle.
  const url = `http://localhost:${port}`;
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) throw new Error(`vite preview exited (${proc.exitCode}):\n${out}`);
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (res.ok) return { proc, url };
    } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 400));
  }
  proc.kill();
  throw new Error(`vite preview did not answer on ${url} within 30s:\n${out}`);
}

async function ensureBuild() {
  return new Promise((resolve, reject) => {
    // `npm run build`, not a bare `vite build` — the build script also prunes
    // pipeline source data out of dist/, so this exercises exactly what ships.
    const proc = spawn(
      process.platform === "win32" ? "npm.cmd" : "npm",
      ["run", "build"],
      { cwd: ROOT, stdio: "ignore", shell: process.platform === "win32" },
    );
    proc.on("exit", code => (code === 0 ? resolve() : reject(new Error(`vite build failed (exit ${code})`))));
    proc.on("error", reject);
  });
}

// ─── Main ────────────────────────────────────────────────────────────────────

const selected = SUITES.filter(s => {
  if (ONLY && !s.file.includes(ONLY)) return false;
  if (NO_UI && s.ui) return false;
  return true;
});

const wantsUI = selected.some(s => s.ui);

console.log(`\nIPL 2027 — pre-push QA  ${new Date().toISOString().slice(0, 16).replace("T", " ")}`);
console.log(`${selected.length} suite(s)${NO_UI ? "  (browser pass skipped)" : ""}`);

const ctx = await buildContext();

let preview = null;
let puppeteer = null;
if (wantsUI) {
  try {
    puppeteer = (await import("puppeteer")).default;
    console.log("building for the browser pass…");
    await ensureBuild();
    preview = await startPreview(PORT);
    console.log(`preview at ${preview.url}`);
  } catch (err) {
    console.error(`\n  UI suite could not start: ${err.message}`);
    console.error("  Continuing without it — re-run with --no-ui to silence this.\n");
    if (preview?.proc) preview.proc.kill();
    preview = null;
  }
}

const suites = [];
let hardError = null;

for (const entry of selected) {
  if (entry.ui && !preview) continue;
  const mod = await import(entry.file);
  try {
    const suite = await mod.run(ctx, entry.ui ? { baseUrl: preview.url, puppeteer } : {});
    suites.push(suite);
    printSuite(suite, { verbose: VERBOSE });
  } catch (err) {
    hardError = err;
    console.error(`\n  ${mod.id} CRASHED: ${err.stack || err.message}`);
    break;
  }
}

if (preview?.proc) preview.proc.kill();

if (!suites.length) {
  console.error("\n  No suites ran — check --only / --no-ui.\n");
  process.exit(1);
}

printSummary(suites);

// ─── Baseline: block on NEW failures only ────────────────────────────────────

const baseline = await loadBaseline();

if (flag("--update-baseline")) {
  const { added, removed, total: kept } = await writeBaseline(suites, baseline);
  console.log(`baseline updated: +${added} accepted, -${removed} resolved, ${kept} total`);
  console.log(`edit scripts/qa/baseline.json to record WHY each one is accepted.\n`);
  process.exit(0);
}

const { fresh, known, stale } = classify(suites, baseline);

if (stale.length) {
  console.log("  Fixed since the baseline was written — delete these entries:");
  for (const { key, removed } of stale) {
    console.log(`    - ${key}${removed ? "  (check no longer exists)" : ""}`);
  }
  console.log("    run:  npm run qa -- --update-baseline\n");
}

if (known.length) {
  console.log(`  ${known.length} accepted failure(s) from baseline.json (not blocking):`);
  for (const { key } of known) console.log(`    · ${key}  ${baseline[key]?.reason ?? ""}`);
  console.log("");
}

if (hardError) {
  console.error("A check module crashed — treat this as a failure.\n");
  process.exit(1);
}

if (fresh.length) {
  console.error(`  ${fresh.length} NEW failure(s) — not in the baseline:`);
  for (const { key, result } of fresh) console.error(`    ✗ ${key}  ${result.msg}`);
  console.error("\n  Fix them, or accept them deliberately with:");
  console.error("      npm run qa -- --update-baseline\n");
  process.exit(1);
}

console.log("  No new failures. Safe to push.\n");
process.exit(0);
