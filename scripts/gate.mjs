// scripts/gate.mjs — the ship gate: this repository's own checks, on one exact commit.
//
//   node scripts/gate.mjs --ref <sha>            lint, build, npm run qa:fast
//   node scripts/gate.mjs --ref <sha> --ui       ...and the browser suite (07-UI)
//   node scripts/gate.mjs --ref <sha> --ui-only  build, then 07-UI only
//
// Nothing here is new judgement: it is QA.md's pre-push routine (`npm run
// lint && npm run qa`) plus the production build, run in a temporary git
// worktree so the verdict describes the commit rather than whatever is in the
// working tree. qa's baseline still applies — a baselined, understood failure
// does not block; a new one does.
//
// node_modules is a junction to the main checkout's, which is right for a flat
// npm project. The junction is unlinked BEFORE the worktree is removed, so the
// removal can never walk into the real node_modules through it.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmdirSync, symlinkSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));

export function sh(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", shell: process.platform === "win32" });
  return { code: r.status ?? 1, out: (r.stdout || "") + (r.stderr || "") };
}

export function withWorktree(ref, fn) {
  if (!existsSync(path.join(ROOT, "node_modules"))) throw new Error("no node_modules in " + ROOT + " — run npm install there first");
  const dir = mkdtempSync(path.join(tmpdir(), "ipl-gate-"));
  const add = sh("git", ["worktree", "add", "--detach", dir, ref], ROOT);
  if (add.code !== 0) throw new Error("git worktree add failed:\n" + add.out);
  const link = path.join(dir, "node_modules");
  symlinkSync(path.join(ROOT, "node_modules"), link, "junction");
  try { return fn(dir); }
  finally {
    try { unlinkSync(link); } catch { try { rmdirSync(link); } catch { /* reported below */ } }
    if (existsSync(link)) console.log(`gate: could not unlink ${link}; worktree left at ${dir} rather than risk deleting through it`);
    else { sh("git", ["worktree", "remove", "--force", dir], ROOT); sh("git", ["worktree", "prune"], ROOT); }
  }
}

function step(name, r) {
  const ok = r.code === 0;
  const tail = r.out.trim().split("\n").slice(ok ? -3 : -40).join("\n");
  console.log(`${ok ? "PASS" : "FAIL"} ${name}\n${tail.replace(/^/gm, "     ")}`);
  return ok;
}

export function runGate(dir, { checks = true, ui = false } = {}) {
  let ok = true;
  if (checks) ok = step("npm run lint (oxlint)", sh("npm", ["run", "-s", "lint"], dir)) && ok;
  ok = step("npm run build", sh("npm", ["run", "-s", "build"], dir)) && ok;
  if (checks) ok = step("npm run qa:fast", sh("npm", ["run", "-s", "qa:fast"], dir)) && ok;
  if (ui && ok) ok = step("real screens 375/768/1280 (qa --only 07)", sh("npm", ["run", "-s", "qa", "--", "--only", "07"], dir)) && ok;
  return ok;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const at = argv.indexOf("--ref");
  const ref = at >= 0 ? argv[at + 1] : "HEAD";
  const uiOnly = argv.includes("--ui-only");
  const ok = withWorktree(ref, dir => runGate(dir, { checks: !uiOnly, ui: uiOnly || argv.includes("--ui") }));
  console.log(ok ? `gate: PASS ${ref}` : `gate: FAIL ${ref}`);
  process.exit(ok ? 0 : 1);
}
