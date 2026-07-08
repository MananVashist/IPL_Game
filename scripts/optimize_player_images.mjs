// One-off: downscale + compress full-res (1024px) player headshots for the mobile APK.
// Reads originals from players_fullres_backup/, writes optimized PNGs (alpha preserved)
// back into public/players/ at 384px with palette quantization. Idempotent-ish: safe to re-run.
import sharp from 'sharp';
import { readdir, mkdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = 'E:/ipl-2027';
const SRC = join(ROOT, 'players_fullres_backup');
const OUT = join(ROOT, 'public/players');
const MAX = 384; // display cards are <=300px; 384 stays crisp on high-DPI phones

await mkdir(OUT, { recursive: true });
const files = (await readdir(SRC)).filter(f => f.toLowerCase().endsWith('.png'));
let done = 0, srcBytes = 0, outBytes = 0, fail = 0;

for (const f of files) {
  try {
    const inPath = join(SRC, f);
    const outPath = join(OUT, f);
    srcBytes += (await stat(inPath)).size;
    await sharp(inPath)
      .resize({ width: MAX, height: MAX, fit: 'inside', withoutEnlargement: true })
      .png({ palette: true, quality: 80, effort: 8, compressionLevel: 9 })
      .toFile(outPath);
    outBytes += (await stat(outPath)).size;
    done++;
    if (done % 50 === 0) console.log(`  ...${done}/${files.length}`);
  } catch (e) {
    fail++;
    console.error(`FAIL ${f}: ${e.message}`);
  }
}
console.log(`\nDone: ${done}/${files.length} (fail ${fail})`);
console.log(`Source: ${(srcBytes / 1048576).toFixed(1)} MB  ->  Output: ${(outBytes / 1048576).toFixed(1)} MB`);
