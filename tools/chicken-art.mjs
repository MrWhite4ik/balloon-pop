// Turns AI-generated pictures on a flat magenta or green background into game layers.
// It cuts the background out in headless Chrome/Chromium (no image libraries needed) and saves a WebP.
//
//   node tools/chicken-art.mjs --chrome <chrome-binary> --in <picture> --out <file.webp> [options]
//
// Options:
//   --key magenta|green   background colour (default magenta)
//   --frame x,y,size      crop this square from the source; use the same frame for every chicken
//                         so all skins and poses line up (default: trim tightly to the subject)
//   --size N              output size in px: the frame's side, or the trimmed piece's longest side (default 320)
//   --erase x,y,w,h       make a rectangle of the source transparent before cropping (repeatable)
//   --holes               also clear background seen through the subject (helmet bars, a ring);
//                         not for subjects that contain the background colour themselves
//   --line x1,y1,x2,y2,width,colour
//                         draw a line, e.g. over a string that is too thin to survive the scaling
//   --flip                mirror the result, for pieces that face left (the chickens face right)
//
// Prints JSON with the trimmed box, so a piece can be placed on the chicken.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const all = (name) => args.flatMap((a, i) => (a === `--${name}` ? [args[i + 1]] : []));
const flag = (name) => args.includes(`--${name}`);
const chrome = opt('chrome');
const input = opt('in');
const output = opt('out');
if (!chrome || !input || !output) {
  console.error('usage: node tools/chicken-art.mjs --chrome <bin> --in <picture> --out <file.webp> [--key magenta|green] [--frame x,y,size] [--size N] [--erase x,y,w,h] [--holes] [--line x1,y1,x2,y2,width,colour] [--flip]');
  process.exit(1);
}
const settings = {
  key: opt('key', 'magenta'),
  frame: opt('frame') ? opt('frame').split(',').map(Number) : null,
  size: Number(opt('size', 320)),
  erase: all('erase').map((r) => r.split(',').map(Number)),
  holes: flag('holes'),
  line: opt('line')?.split(','),
  flip: flag('flip'),
};

const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }[extname(input).toLowerCase()];
const dataUrl = `data:${mime};base64,${readFileSync(input).toString('base64')}`;

// Runs inside the browser page.
const process_ = async (src, s) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const w = img.naturalWidth, h = img.naturalHeight, n = w * h;
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, w, h);
  const p = d.data;

  // Erased areas become background colour, so background removal also reaches what they enclosed.
  for (const [ex, ey, ew, eh] of s.erase) {
    for (let y = Math.max(0, ey); y < Math.min(h, ey + eh); y++) {
      for (let x = Math.max(0, ex); x < Math.min(w, ex + ew); x++) {
        const i = (y * w + x) * 4;
        p[i] = s.key === 'green' ? 0 : 255; p[i + 1] = s.key === 'green' ? 255 : 0; p[i + 2] = s.key === 'green' ? 0 : 255;
      }
    }
  }
  // How strongly each pixel looks like the background colour.
  const spill = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    const r = p[j * 4], g = p[j * 4 + 1], b = p[j * 4 + 2];
    spill[j] = s.key === 'green' ? g - Math.max(r, b) : Math.min(r, b) - g;
  }
  // Background = key-coloured pixels connected to the border, so the same colour inside the
  // subject (green feathers on a green screen) stays.
  const bg = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0, tail = 0;
  const seed = (j) => { if (!bg[j] && spill[j] > 90) { bg[j] = 1; queue[tail++] = j; } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  // Holes are not connected to the border, so start from every (almost) pure background pixel.
  if (s.holes) for (let j = 0; j < n; j++) if (spill[j] > 200) seed(j);
  while (head < tail) {
    const j = queue[head++], x = j % w;
    if (x > 0) seed(j - 1); if (x < w - 1) seed(j + 1); if (j >= w) seed(j - w); if (j < n - w) seed(j + w);
  }
  // Edge band: subject pixels near the background get soft alpha and lose the background's tint.
  const BAND = 6;
  const dist = new Uint8Array(n).fill(255);
  for (let j = 0; j < n; j++) if (bg[j]) dist[j] = 0;
  for (let pass = 1; pass <= BAND; pass++) {
    for (let j = 0; j < n; j++) {
      if (dist[j] !== 255) continue;
      const x = j % w, prev = pass - 1;
      if ((x > 0 && dist[j - 1] === prev) || (x < w - 1 && dist[j + 1] === prev) || (j >= w && dist[j - w] === prev) || (j < n - w && dist[j + w] === prev)) dist[j] = pass;
    }
  }
  for (let j = 0; j < n; j++) {
    const i = j * 4;
    let alpha = 1;
    if (bg[j]) alpha = 0;
    else if (dist[j] <= BAND && spill[j] > 0) {
      const t = Math.min(1, Math.max(0, (spill[j] - 25) / 90));
      alpha = 1 - t * t * (3 - 2 * t);
      if (s.key === 'green') p[i + 1] -= spill[j]; else { p[i] -= spill[j]; p[i + 2] -= spill[j]; }
    } else if (s.key !== 'green' && spill[j] > 15) {
      p[i] -= spill[j] - 15; p[i + 2] -= spill[j] - 15;
    }
    p[i + 3] = Math.round(alpha * 255);
  }
  ctx.putImageData(d, 0, 0);
  if (s.line) {
    const [x1, y1, x2, y2, width, colour] = s.line;
    ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  // Box around everything that stayed.
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let j = 0; j < n; j++) {
    if (p[j * 4 + 3] > 25) {
      const x = j % w, y = (j / w) | 0;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  let sx, sy, sw, sh, ow, oh;
  if (s.frame) {
    [sx, sy, sw] = s.frame; sh = sw; ow = oh = s.size;
  } else {
    sx = minX; sy = minY; sw = maxX - minX + 1; sh = maxY - minY + 1;
    const scale = s.size / Math.max(sw, sh);
    ow = Math.round(sw * scale); oh = Math.round(sh * scale);
  }
  const outCanvas = Object.assign(document.createElement('canvas'), { width: ow, height: oh });
  const oc = outCanvas.getContext('2d');
  oc.imageSmoothingQuality = 'high';
  if (s.flip) { oc.translate(ow, 0); oc.scale(-1, 1); }
  oc.drawImage(c, sx, sy, sw, sh, 0, 0, ow, oh);
  return { source: [w, h], subject: [minX, minY, maxX, maxY], output: [ow, oh], webp: outCanvas.toDataURL('image/webp', 0.9) };
};

const profile = mkdtempSync(join(tmpdir(), 'chicken-art-'));
const port = 9400 + Math.floor(Math.random() * 500);
const browser = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let targets;
  for (let i = 0; i < 50 && !targets; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); }
  }
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const reply = await new Promise((resolve) => {
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === 1) resolve(m); };
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: `(${process_})(${JSON.stringify(dataUrl)}, ${JSON.stringify(settings)})`, awaitPromise: true, returnByValue: true } }));
  });
  const v = reply.result?.result?.value;
  if (!v) throw new Error(JSON.stringify(reply.result?.exceptionDetails ?? reply));
  writeFileSync(output, Buffer.from(v.webp.split(',')[1], 'base64'));
  console.log(JSON.stringify({ out: output, source: v.source, subject: v.subject, output: v.output }));
  ws.close();
} finally {
  browser.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
