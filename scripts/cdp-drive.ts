/**
 * Tiny CDP driver for capturing store-listing media from a headless Chromium (Edge or Chrome)
 * started with --remote-debugging-port. Each argument is one step:
 *   open:<w>x<h>:<url> (new tab; use alone)  goto:<url>  wait:<ms>  key:<key>  click:<x>,<y>  js:<expr>  shot:<file.png>
 *   clipshot:<file>,x,y,w,h,scale  wheel:x,y,dy  move:x,y
 *   frames:<dir>,<count>,<intervalMs>   (numbered PNG screenshots for a GIF)
 * Usage: tsx scripts/cdp-drive.ts [--port 9333] step step ...
 * Also a module: capture-hero.ts reuses connect, openTab, pressKey and sleep.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export type Send = (method: string, params?: object) => Promise<Record<string, unknown>>;
type Msg = { id?: number; result?: Record<string, unknown>; error?: { message: string } };

export async function connect(port: number): Promise<Send> {
  const list = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as { type: string; webSocketDebuggerUrl: string }[];
  const page = list.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target');
  return connectUrl(page.webSocketDebuggerUrl);
}

async function connectUrl(url: string): Promise<Send> {
  const ws = new WebSocket(url);
  await new Promise((ok, fail) => ((ws.onopen = ok), (ws.onerror = fail)));
  let next = 1;
  const waiting = new Map<number, (m: Msg) => void>();
  ws.onmessage = (ev) => {
    const m = JSON.parse(String(ev.data)) as Msg;
    if (m.id !== undefined) waiting.get(m.id)?.(m);
  };
  return (method, params = {}) =>
    new Promise((ok, fail) => {
      const id = next++;
      waiting.set(id, (m) => (m.error ? fail(new Error(`${method}: ${m.error.message}`)) : ok(m.result ?? {})));
      ws.send(JSON.stringify({ id, method, params }));
    });
}

/** The office URL with the first-run welcome turned off (?welcome=0), so captures show the office itself. */
export function noWelcome(url: string): string {
  if (!/^https?:/.test(url)) return url;
  const u = new URL(url);
  u.searchParams.set('welcome', '0');
  return u.toString();
}

/** Opens a fresh tab at a fixed size (headless windows cannot be resized from CDP) and closes the rest. */
export async function openTab(port: number, width: number, height: number, url: string): Promise<void> {
  const version = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()) as { webSocketDebuggerUrl: string };
  const send = await connectUrl(version.webSocketDebuggerUrl);
  const list = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as { type: string; id: string }[];
  const { targetId } = (await send('Target.createTarget', { url: noWelcome(url), width, height, newWindow: true })) as { targetId: string };
  for (const t of list.filter((t) => t.type === 'page')) await send('Target.closeTarget', { targetId: t.id });
  // the window size includes (invisible) browser chrome: grow it until the viewport is exact
  const { windowId } = (await send('Browser.getWindowForTarget', { targetId })) as { windowId: number };
  const page = await connect(port);
  for (let i = 0; i < 6; i++) {
    await sleep(300);
    const r = await page('Runtime.evaluate', { expression: '[innerWidth, innerHeight]', returnByValue: true });
    const [iw, ih] = (r.result as { value: [number, number] }).value;
    if (iw === width && ih === height) return;
    const { bounds } = (await send('Browser.getWindowBounds', { windowId })) as { bounds: { width: number; height: number } };
    await send('Browser.setWindowBounds', { windowId, bounds: { width: bounds.width + width - iw, height: bounds.height + height - ih } });
  }
  throw new Error('could not size the viewport');
}

const KEYS: Record<string, { code: string; key: string; keyCode: number }> = {
  Escape: { code: 'Escape', key: 'Escape', keyCode: 27 },
  Enter: { code: 'Enter', key: 'Enter', keyCode: 13 },
  ArrowUp: { code: 'ArrowUp', key: 'ArrowUp', keyCode: 38 },
  ArrowDown: { code: 'ArrowDown', key: 'ArrowDown', keyCode: 40 },
  ArrowLeft: { code: 'ArrowLeft', key: 'ArrowLeft', keyCode: 37 },
  ArrowRight: { code: 'ArrowRight', key: 'ArrowRight', keyCode: 39 },
};

function keyInfo(k: string): { code: string; key: string; keyCode: number; text?: string } {
  if (KEYS[k]) return KEYS[k]!;
  const up = k.toUpperCase();
  const code = /\d/.test(k) ? `Digit${k}` : `Key${up}`;
  return { code, key: k, keyCode: up.charCodeAt(0), text: k };
}

export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export async function pressKey(send: Send, key: string): Promise<void> {
  const k = keyInfo(key);
  const base = { key: k.key, code: k.code, windowsVirtualKeyCode: k.keyCode };
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, text: k.text });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const portAt = argv.indexOf('--port');
  const port = portAt >= 0 ? Number(argv.splice(portAt, 2)[1]) : 9333;
  const send = await connect(port);
  const shot = async (file: string): Promise<void> => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(file, Buffer.from(String(r.data), 'base64'));
  };
  for (const step of argv) {
    const [op, ...rest] = step.split(':');
    const arg = rest.join(':');
    if (op === 'open') {
      const [size, ...u] = arg.split(':');
      const [w, h] = size!.split('x').map(Number);
      await openTab(port, w!, h!, u.join(':'));
      process.exit(0);
    } else if (op === 'goto') await send('Page.navigate', { url: noWelcome(arg) });
    else if (op === 'wait') await sleep(Number(arg));
    else if (op === 'key') await pressKey(send, arg);
    else if (op === 'click' || op === 'move') {
      const [x, y] = arg.split(',').map(Number);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      if (op === 'click') {
        await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
        await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      }
    } else if (op === 'js') {
      const r = await send('Runtime.evaluate', { expression: arg, returnByValue: true, awaitPromise: true });
      process.stdout.write(`${JSON.stringify((r.result as { value?: unknown })?.value)}\n`);
    } else if (op === 'shot') await shot(arg);
    else if (op === 'clipshot') {
      // clipshot:<file>,x,y,w,h,scale  (scale > 1 renders at a higher device pixel ratio)
      const [file, x, y, width, height, scale] = arg.split(',');
      const clip = { x: Number(x), y: Number(y), width: Number(width), height: Number(height), scale: Number(scale ?? 1) };
      const r = await send('Page.captureScreenshot', { format: 'png', clip });
      writeFileSync(file!, Buffer.from(String(r.data), 'base64'));
    } else if (op === 'wheel') {
      const [x, y, dy] = arg.split(',').map(Number);
      await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy });
    }
    else if (op === 'frames') {
      const [dir, count, every] = arg.split(',');
      mkdirSync(dir!, { recursive: true });
      for (let i = 0; i < Number(count); i++) {
        const t = Date.now();
        await shot(join(dir!, `f${String(i).padStart(4, '0')}.png`));
        await sleep(Math.max(0, Number(every) - (Date.now() - t)));
      }
    } else throw new Error(`unknown step ${step}`);
  }
  process.exit(0);
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/cdp-drive.ts')) main().catch((e: unknown) => {
  process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
