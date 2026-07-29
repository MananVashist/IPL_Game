// scripts/qa/checks/02-assets.mjs — player headshots, franchise logos, and every
// hardcoded asset path in the source. Catches the silent-404 class of bug where
// an onError handler hides a broken image.
import { Suite } from "../lib/harness.mjs";

// APK budget (see the mobile pipeline notes): headshots are 384px optimised.
const MAX_PLAYER_IMG_BYTES = 120 * 1024;
const MAX_PLAYERS_DIR_BYTES = 20 * 1024 * 1024;

export const id = "02-ASSETS";
export const title = "Images, logos & asset paths";

export async function run(ctx) {
  const s = new Suite(id, title);
  const { players, playerImages, teamLogos, squads, TEAM_META } = ctx;

  // ── Player headshots ───────────────────────────────────────────────────────
  // Resolution order (context.md §1.8): /players/{fileKey}.png → imageUrl →
  // placeholder. A missing file silently degrades to the placeholder, so it has
  // to be checked on disk.
  const missing = players
    .filter(p => !playerImages.has(`${p.fileKey}.png`))
    .map(p => ({ name: p.name, why: `no public/players/${p.fileKey}.png` }));
  // Squad players are user-facing on every screen; free agents matter less.
  const missingSquad = missing.filter(m => players.find(p => p.name === m.name)?.__team);
  s.expectNone("headshot-present-squad", missingSquad,
    n => n ? `${n} squad player(s) have no headshot` : "every squad player has a headshot");
  s.expectNone("headshot-present-pool",
    missing.filter(m => !missingSquad.includes(m)),
    n => n ? `${n} free agent(s) have no headshot` : "every free agent has a headshot",
    { soft: true });

  s.expectNone("placeholder-exists",
    playerImages.has("placeholder.png") ? [] : [{ label: "public/players/placeholder.png" }],
    n => n ? "the fallback placeholder headshot is missing" : "fallback placeholder headshot present");

  // ── Franchise logos ────────────────────────────────────────────────────────
  const missingLogos = Object.keys(squads)
    .filter(t => !teamLogos.has(`${t}.png`))
    .map(t => ({ name: t, why: `no public/TeamLogos/${t}.png` }));
  s.expectNone("team-logos", missingLogos,
    n => n ? `${n} franchise logo(s) missing` : `all ${Object.keys(squads).length} franchise logos present`);

  // ── Hardcoded asset paths in source ────────────────────────────────────────
  // This is the check that catches "/logos/IPL.png" — a path that looks right,
  // 404s at runtime, and is hidden by an onError handler.
  const pathRe = /["'`](\/(?:players|TeamLogos|logos|misc|icons)[^"'`${}\s]*)["'`]/g;
  const broken = [];
  for (const [file, src] of Object.entries(ctx.sourceFiles)) {
    if (/Data1|Engine\.js$|^src\/Components\.jsx|ExtendedPlayerData|PlayerImageRegistry/.test(file)) continue;
    for (const m of src.matchAll(pathRe)) {
      const rel = m[1];
      if (rel.includes("$")) continue;                    // template literal, resolved at runtime
      if (!ctx.exists(`public${rel}`)) {
        broken.push({ label: `${file} → ${rel} (no public${rel})` });
      }
    }
  }
  s.expectNone("static-asset-paths", broken,
    n => n ? `${n} hardcoded asset path(s) resolve to nothing` : "every hardcoded asset path resolves on disk");

  // ── TEAM_META logo URLs ────────────────────────────────────────────────────
  // Remote CDN logos can't be verified offline; just assert they're declared and
  // that any local path among them exists.
  const metaLogo = [];
  for (const [code, meta] of Object.entries(TEAM_META || {})) {
    if (!meta?.logo) { metaLogo.push({ name: code, why: "no logo in TEAM_META" }); continue; }
    if (meta.logo.startsWith("/") && !ctx.exists(`public${meta.logo}`))
      metaLogo.push({ name: code, why: `local logo ${meta.logo} missing` });
  }
  s.expectNone("team-meta-logos", metaLogo,
    n => n ? `${n} TEAM_META logo problem(s)` : "every franchise declares a logo");

  // ── Weight budget (APK bloat guard) ────────────────────────────────────────
  let total = 0;
  const heavy = [];
  for (const f of ctx.playerImageList) {
    const size = await ctx.fileSize(`public/players/${f}`);
    if (size === null) continue;
    total += size;
    if (size > MAX_PLAYER_IMG_BYTES) heavy.push({ label: `${f} — ${(size / 1024).toFixed(0)}KB` });
  }
  s.expectNone("headshot-weight", heavy,
    n => n ? `${n} headshot(s) over ${MAX_PLAYER_IMG_BYTES / 1024}KB — re-run scripts/optimize_player_images.mjs`
           : `all headshots under ${MAX_PLAYER_IMG_BYTES / 1024}KB`,
    { soft: true });
  s.expectRange("headshot-dir-size", total, 0, MAX_PLAYERS_DIR_BYTES,
    `public/players total = ${(total / 1024 / 1024).toFixed(1)}MB`);

  // ── Orphans ────────────────────────────────────────────────────────────────
  const used = new Set(players.map(p => `${p.fileKey}.png`));
  used.add("placeholder.png");
  const orphans = ctx.playerImageList.filter(f => !used.has(f)).map(f => ({ label: f }));
  s.expectNone("orphan-headshots", orphans,
    n => n ? `${n} headshot(s) belong to no player (dead weight in the APK)` : "no orphaned headshots",
    { soft: true });

  return s;
}
