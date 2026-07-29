// scripts/make_placeholder.mjs — regenerates public/players/placeholder.png,
// the last link in the headshot fallback chain (context.md §1.8:
// /players/{fileKey}.png → imageUrl → placeholder.png). It was missing, so any
// player without a headshot rendered a broken-image icon.
//
//   node scripts/make_placeholder.mjs
import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const OUT = path.join(ROOT, "public", "players", "placeholder.png");
const SIZE = 384;   // matches the optimised headshot size

// Neutral jersey-less silhouette. Deliberately low-contrast so it reads as
// "no photo" rather than as a real player.
const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 384 384">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%"   stop-color="#2a3040"/>
      <stop offset="100%" stop-color="#171b24"/>
    </linearGradient>
  </defs>
  <rect width="384" height="384" fill="url(#g)"/>
  <g fill="#4a5468" opacity="0.85">
    <circle cx="192" cy="150" r="60"/>
    <path d="M192 226c-62 0-112 40-120 94a8 8 0 0 0 8 9h224a8 8 0 0 0 8-9c-8-54-58-94-120-94z"/>
  </g>
</svg>`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(OUT);
console.log(`wrote ${path.relative(ROOT, OUT)}`);
