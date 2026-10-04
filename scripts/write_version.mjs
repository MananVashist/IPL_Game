// scripts/write_version.mjs — stamp dist/version.json with the commit being built.
//
// Runs as the last step of `npm run build`, so every deploy (Vercel builds main
// into production on push) serves /version.json naming its own commit. That is
// how scripts/ship.mjs tells "production serves what I pushed" from "the
// previous build is still answering 200". Outside Vercel it falls back to git,
// so a local build is honest about what it describes.
import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIST = path.join(ROOT, "dist");
const git = (...a) => { try { return execFileSync("git", a, { cwd: ROOT, encoding: "utf8" }).trim(); } catch { return null; } };

if (!existsSync(DIST)) {
  console.error("write_version: no dist/ — run the build first");
  process.exit(1);
}
const version = {
  commit: process.env.VERCEL_GIT_COMMIT_SHA || process.env.COMMIT_REF || git("rev-parse", "HEAD"),
  branch: process.env.VERCEL_GIT_COMMIT_REF || process.env.BRANCH || git("rev-parse", "--abbrev-ref", "HEAD"),
  deploymentId: process.env.VERCEL_DEPLOYMENT_ID || process.env.DEPLOY_ID || null,
  env: process.env.VERCEL_ENV || process.env.CONTEXT || "local",
  builtAt: new Date().toISOString(),
};
writeFileSync(path.join(DIST, "version.json"), JSON.stringify(version, null, 2) + "\n");
console.log(`write_version: dist/version.json for ${version.commit}`);
