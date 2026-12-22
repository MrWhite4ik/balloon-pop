// Runs a function inside a headless Chrome/Chromium page and returns what it returns,
// so the picture tools can use the browser's canvas instead of an image library.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function runInChrome(chrome, fn, ...args) {
  const profile = mkdtempSync(join(tmpdir(), 'chicken-art-'));
  const port = 9400 + Math.floor(Math.random() * 500);
  const browser = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  try {
    let targets;
    for (let i = 0; i < 50 && !targets; i++) {
      try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); }
    }
    const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    const expression = `(${fn})(${args.map((a) => JSON.stringify(a)).join(', ')})`;
    const reply = await new Promise((resolve) => {
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === 1) resolve(m); };
      ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
    });
    ws.close();
    const value = reply.result?.result?.value;
    if (!value) throw new Error(JSON.stringify(reply.result?.exceptionDetails ?? reply));
    return value;
  } finally {
    browser.kill();
    await sleep(300);
    rmSync(profile, { recursive: true, force: true });
  }
}
