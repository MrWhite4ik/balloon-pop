// Opens the folded wing in every skin picture into a spread wing, for the flying animation.
// All skins are cut with the same frame, so the folded wing is in the same place in each of them.
//
//   node tools/chicken-wings.mjs --chrome <chrome-binary>
//
// Reads src/assets/chickens/skins/*.webp and writes src/assets/chickens/wings/<skin>.webp.
// Prints where the wing goes on the chicken and where it hinges: WING_ART in chicken-art.ts.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInChrome } from './run-in-chrome.mjs';

const chrome = process.argv[process.argv.indexOf('--chrome') + 1];
if (!process.argv.includes('--chrome') || !chrome) {
  console.error('usage: node tools/chicken-wings.mjs --chrome <bin>');
  process.exit(1);
}

// All numbers are % of the chicken's square box.
const wing = {
  outline: [[57.5, 43], [54, 41], [50, 39.8], [45, 39.8], [40, 41], [35, 44], [31, 47], [27, 51], [24.5, 55], [22.8, 58.5], [23.3, 60.6], [30, 61.6], [38, 62.2], [45, 61.8], [50, 60.4], [53.8, 57.8], [56.5, 53], [58.5, 47.5]],
  shoulder: [56, 45.5],
  // The folded wing points this far below straight back.
  droop: 24,
  // Copies of it, turned up around the shoulder and stretched: from the trailing to the leading feathers.
  feathers: [
    { turn: 26, long: 1.05, wide: 0.85 },
    { turn: 42, long: 1.25, wide: 0.85 },
    { turn: 58, long: 1.42, wide: 0.85 },
    { turn: 74, long: 1.52, wide: 0.85 },
    { turn: 90, long: 1.55, wide: 0.8 },
  ],
  // Size of the picture's longest side in px.
  size: 200,
};

// Runs inside the browser page.
const open = async (src, w) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  // Room around the box, because the open wing reaches above the chicken.
  const k = 8, pad = 40, side = (100 + 2 * pad) * k;
  const c = Object.assign(document.createElement('canvas'), { width: side, height: side });
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  const [sx, sy] = w.shoulder;
  const along = ((180 - w.droop) * Math.PI) / 180;
  for (const f of w.feathers) {
    ctx.save();
    ctx.translate((sx + pad) * k, (sy + pad) * k);
    ctx.rotate((f.turn * Math.PI) / 180);
    ctx.rotate(along); ctx.scale(f.long, f.wide); ctx.rotate(-along);
    ctx.beginPath();
    for (const [x, y] of w.outline) ctx.lineTo((x - sx) * k, (y - sy) * k);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, -sx * k, -sy * k, 100 * k, 100 * k);
    ctx.restore();
  }
  const p = ctx.getImageData(0, 0, side, side).data;
  let minX = side, minY = side, maxX = 0, maxY = 0;
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) if (p[(y * side + x) * 4 + 3] > 25) {
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const bw = maxX - minX + 1, bh = maxY - minY + 1, scale = w.size / Math.max(bw, bh);
  const out = Object.assign(document.createElement('canvas'), { width: Math.round(bw * scale), height: Math.round(bh * scale) });
  const oc = out.getContext('2d');
  oc.imageSmoothingQuality = 'high';
  oc.drawImage(c, minX, minY, bw, bh, 0, 0, out.width, out.height);
  const round = (n) => Math.round(n * 10) / 10;
  return {
    webp: out.toDataURL('image/webp', 0.9),
    place: {
      left: round(minX / k - pad), top: round(minY / k - pad), width: round(bw / k),
      hinge: { x: round((((sx + pad) * k - minX) / bw) * 100), y: round((((sy + pad) * k - minY) / bh) * 100) },
    },
  };
};

const dir = fileURLToPath(new URL('../src/assets/chickens/', import.meta.url));
mkdirSync(`${dir}wings`, { recursive: true });
for (const file of readdirSync(`${dir}skins`).filter((f) => f.endsWith('.webp'))) {
  const src = `data:image/webp;base64,${readFileSync(`${dir}skins/${file}`).toString('base64')}`;
  const { webp, place } = await runInChrome(chrome, open, src, wing);
  writeFileSync(`${dir}wings/${file}`, Buffer.from(webp.split(',')[1], 'base64'));
  console.log(file, JSON.stringify(place));
}
