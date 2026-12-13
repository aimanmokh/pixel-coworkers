/**
 * Captures the store-listing media (extension/media) from a running demo in a headless Chromium,
 * then crops and palette-encodes it with ffmpeg (nearest-neighbour only, no dithering: crisp pixels).
 *
 *   tsx scripts/capture-media.ts shoot <demo url with token> <raw dir> [shot ...] [--port 9333] [--slow <url>]
 *   tsx scripts/capture-media.ts encode <raw dir> <media dir>
 *
 * Shots: day night weather scene follow roster editor templates boss-talk dog hero (default: all).
 * Start the demo with a scratch HOME / USERPROFILE so nothing writes to the real ~/.bullpen, and the
 * browser with --remote-debugging-port and a scratch --user-data-dir. `hero` wants a second demo at
 * --speed 0.25 (--slow <its url>): the page clock runs SLOW times slower so every headless frame is a
 * small step of app time. boss-talk and dog wait for the moment (an agent reporting to the boss, the
 * dog at heel) by reading the boss's "E: ..." prompt off the screen; each keeps a few candidates.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { connect, openTab, pressKey, sleep, type Send } from './cdp-drive';
import { readPng } from './png-read';

const VIEW = { w: 1280, h: 800 };
const SPRING_DAY = '&hour=11&month=4&weather=clear';
const SLOW = 4;
/** `crop` is what the capture keeps (page pixels), `trim` the part of it the GIF shows (x, y, w, h). */
const HERO = { fps: 8, seconds: 5, crop: [200, 120, 880, 560] as const, trim: [0, 100, 720, 460] as const };
/** Width in screen pixels of the boss's prompt box for each action (it is drawn at a fixed size). */
const PROMPT = { talk: 258, pet: 126 } as const;
const PROMPT_INK = [28, 26, 38] as const;
const TALK_TEXT = 'Looks good. Before you wrap up, can you check the mobile layout too?';

interface Ctx {
  readonly port: number;
  readonly url: string;
  readonly slowUrl: string | null;
  readonly out: string;
  send: Send;
}

const evaluate = async <T>(send: Send, expression: string): Promise<T> => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(`page: ${JSON.stringify(r.exceptionDetails).slice(0, 300)}`);
  return (r.result as { value: T }).value;
};

async function shot(c: Ctx, name: string, clip?: { x: number; y: number; width: number; height: number; scale: number }): Promise<string> {
  const r = await c.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) });
  const file = join(c.out, `${name}.png`);
  writeFileSync(file, Buffer.from(String(r.data), 'base64'));
  return file;
}

async function fresh(c: Ctx, query: string, url = c.url, before?: string): Promise<void> {
  await openTab(c.port, VIEW.w, VIEW.h, 'about:blank');
  c.send = await connect(c.port);
  await c.send('Page.enable');
  if (before) await c.send('Page.addScriptToEvaluateOnNewDocument', { source: before });
  await c.send('Page.navigate', { url: url + query });
  await sleep(6000);
  await evaluate(c.send, "localStorage.removeItem('bullpen.scene'); 1");
}

/** Click the button with this label; false when there is none (the editor tour only shows on first run). */
const clickButton = (c: Ctx, text: string): Promise<boolean> =>
  evaluate(c.send, `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(text)}); b?.click(); return !!b; })()`);

const setPanel = (c: Ctx, open: boolean): Promise<unknown> =>
  evaluate(c.send, `(() => { const t = document.querySelector('.side-toggle'); if (t.textContent.includes('Hide') !== ${open}) t.click(); })()`);

async function click(send: Send, x: number, y: number): Promise<void> {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

async function hold(send: Send, key: string, ms: number): Promise<void> {
  const k = { key, code: `Key${key.toUpperCase()}`, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) };
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...k, text: key });
  await sleep(ms);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
}

/** The office overview: panel hidden, building fitted; a few takes a few seconds apart to pick from. */
async function overview(c: Ctx, name: string, query: string, takes: number): Promise<void> {
  await fresh(c, query);
  await setPanel(c, false);
  await pressKey(c.send, '0');
  for (let i = 0; i < takes; i++) {
    await sleep(4000);
    await shot(c, `${name}-${i}`);
  }
}

/** People on the canvas, found from its hover title: [title, x, y of the feet]. */
const PEOPLE = `(() => {
  const st = document.getElementById('stage'); const r = st.getBoundingClientRect(); const hits = {};
  for (let y = r.top + 4; y < r.bottom; y += 6) for (let x = r.left + 4; x < r.right; x += 6) {
    st.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true }));
    if (st.title) (hits[st.title.split(':')[0]] ??= { t: st.title, xs: [], ys: [] }, hits[st.title.split(':')[0]].xs.push(x), hits[st.title.split(':')[0]].ys.push(y));
  }
  return Object.values(hits).map((h) => [h.t, Math.round(h.xs.reduce((a, b) => a + b) / h.xs.length), Math.max(...h.ys)]);
})()`;

async function follow(c: Ctx): Promise<void> {
  await fresh(c, SPRING_DAY);
  await setPanel(c, false);
  await pressKey(c.send, '0');
  for (let i = 0; i < 20; i++) {
    const people = await evaluate<[string, number, number][]>(c.send, PEOPLE);
    const adam = people.find(([t]) => t.startsWith('shop-api') && !t.includes('→'));
    if (adam) {
      await click(c.send, adam[1], adam[2] - 12);
      break;
    }
    await sleep(1500);
  }
  await sleep(2500);
  await shot(c, 'follow');
}

async function roster(c: Ctx): Promise<void> {
  await fresh(c, SPRING_DAY);
  await setPanel(c, true);
  // the helpers' row appears once the lead hires its team
  for (let i = 0; i < 60 && !(await evaluate<boolean>(c.send, "/at work|all done/.test(document.querySelector('.team-toggle')?.textContent ?? '')")); i++) await sleep(1000);
  await evaluate(c.send, "document.querySelector('.team-toggle').click()");
  await sleep(1500);
  await shot(c, 'roster', { x: 942, y: 52, width: 338, height: 680, scale: 2 });
}

async function scene(c: Ctx): Promise<void> {
  await fresh(c, '');
  await setPanel(c, false);
  await pressKey(c.send, '0');
  await evaluate(c.send, "[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Scene')).click()");
  for (const chip of ['Dusk', 'Clear', 'Spring'])
    await evaluate(c.send, `[...document.querySelectorAll('label.scene-chip')].find((l) => l.textContent.trim() === '${chip}').click()`);
  await sleep(2500);
  await shot(c, 'scene');
  await evaluate(c.send, "document.querySelector('.scene-reset').click()");
}

async function editor(c: Ctx): Promise<void> {
  await fresh(c, SPRING_DAY);
  await setPanel(c, false);
  await clickButton(c, 'Edit office');
  await sleep(2500);
  await clickButton(c, 'Skip tour');
  await sleep(600);
  await click(c.send, 418, 500); // the lobby sofa
  await sleep(1200);
  await shot(c, 'editor');
  await pressKey(c.send, 'Escape');
  await clickButton(c, 'New');
  await sleep(1500);
  await shot(c, 'templates');
}

/** The longest run of the prompt's ink that fills at least three rows: the box's width, 0 if none. */
async function promptWidth(c: Ctx): Promise<number> {
  const file = await shot(c, 'prompt-probe', { x: 300, y: 280, width: 680, height: 180, scale: 1 });
  const img = readPng(file);
  const rows = new Map<number, number>();
  for (let y = 0; y < img.h; y++) {
    let run = 0;
    let best = 0;
    for (let x = 0; x < img.w; x++) {
      const i = (y * img.w + x) * 4;
      const ink = img.px[i] === PROMPT_INK[0] && img.px[i + 1] === PROMPT_INK[1] && img.px[i + 2] === PROMPT_INK[2];
      run = ink ? run + 1 : 0;
      best = Math.max(best, run);
    }
    if (best >= 40) rows.set(best, (rows.get(best) ?? 0) + 1);
  }
  return Math.max(0, ...[...rows].filter(([, n]) => n >= 3).map(([w]) => w));
}

/** Walk as Boss from the canteen floor, where agents come to report and the dog comes by. */
async function bossOnFoot(c: Ctx): Promise<void> {
  await fresh(c, SPRING_DAY);
  await setPanel(c, false);
  await pressKey(c.send, 'b');
  await sleep(1500);
  await click(c.send, 610, 690);
  await sleep(3500);
}

async function waitForPrompt(c: Ctx, width: number, ms: number): Promise<boolean> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (Math.abs((await promptWidth(c)) - width) <= 2) return true;
    await sleep(120);
  }
  return false;
}

/** E next to an agent opens the talk box. The box often covers the prompt, so keep several takes to pick from. */
async function bossTalk(c: Ctx): Promise<void> {
  await bossOnFoot(c);
  let kept = 0;
  for (let tries = 0; kept < 8 && tries < 40; tries++) {
    if (!(await waitForPrompt(c, PROMPT.talk, 60_000))) break;
    await pressKey(c.send, 'e');
    await sleep(300);
    if (!(await evaluate<boolean>(c.send, "!document.querySelector('.talk-box').hidden"))) continue;
    await c.send('Input.insertText', { text: TALK_TEXT });
    await sleep(500);
    await shot(c, `boss-talk-${kept++}`);
    await pressKey(c.send, 'Escape');
    await hold(c.send, 'wasd'[tries % 4]!, 160);
    await sleep(600);
  }
}

/** E next to the dog pets it; it then follows at heel, so step into the open and pet it again for the hearts. */
async function dog(c: Ctx): Promise<void> {
  await bossOnFoot(c);
  if (!(await waitForPrompt(c, PROMPT.pet, 300_000))) throw new Error('the dog never came by');
  await pressKey(c.send, 'e');
  await sleep(4500);
  await hold(c.send, 'w', 500);
  await sleep(2200);
  await pressKey(c.send, 'e');
  for (let i = 0; i < 5; i++) {
    await sleep(150);
    await shot(c, `dog-${i}`);
  }
}

/** Installed before the app's scripts: app time runs SLOW times slower than wall time. */
const SLOW_CLOCK = `(() => {
  const K = ${SLOW}; const pNow = performance.now.bind(performance); const p0 = pNow();
  const RealDate = Date; const d0 = RealDate.now(); const now = () => d0 + (RealDate.now() - d0) / K;
  performance.now = () => p0 + (pNow() - p0) / K;
  class SlowDate extends RealDate { constructor(...a) { a.length ? super(...a) : super(now()); } static now() { return now(); } }
  window.Date = SlowDate;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => cb(p0 + (t - p0) / K));
  const st = window.setTimeout.bind(window); const si = window.setInterval.bind(window);
  window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) * K, ...a);
  window.setInterval = (f, ms, ...a) => si(f, (ms || 0) * K, ...a);
})();`;

/** Raw frames of the busy office with their app times; `encode` resamples them to a steady rate. */
async function hero(c: Ctx): Promise<void> {
  if (!c.slowUrl) throw new Error('hero needs --slow <url of a demo at --speed 0.25>');
  const dir = join(c.out, 'hero');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  await fresh(c, SPRING_DAY, c.slowUrl, SLOW_CLOCK);
  await setPanel(c, false);
  await pressKey(c.send, '0');
  await pressKey(c.send, '+');
  // let the slowed office fill up: the team walks in at a quarter speed
  await sleep(90_000);
  const [x, y, width, height] = HERO.crop;
  const times: number[] = [];
  const start = await evaluate<number>(c.send, 'performance.now() / 1000');
  for (let i = 0; times.at(-1) === undefined || times.at(-1)! < HERO.seconds + 0.5; i++) {
    times.push((await evaluate<number>(c.send, 'performance.now() / 1000')) - start);
    const r = await c.send('Page.captureScreenshot', { format: 'png', clip: { x, y, width, height, scale: 1 } });
    writeFileSync(join(dir, `r${String(i).padStart(4, '0')}.png`), Buffer.from(String(r.data), 'base64'));
  }
  writeFileSync(join(dir, 'times.json'), JSON.stringify(times));
}

const SHOTS: Record<string, (c: Ctx) => Promise<void>> = {
  day: (c) => overview(c, 'day', SPRING_DAY, 8),
  night: (c) => overview(c, 'night', '&hour=21.5&month=4&weather=clear', 3),
  weather: (c) => overview(c, 'weather', '&hour=14&month=4&weather=rain', 2),
  scene,
  follow,
  roster,
  editor,
  'boss-talk': bossTalk,
  dog,
  hero,
};

async function shoot(argv: string[]): Promise<void> {
  const flag = (name: string): string | null => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv.splice(i, 2)[1]! : null;
  };
  const port = Number(flag('--port') ?? 9333);
  const slowUrl = flag('--slow');
  const [url, out, ...names] = argv;
  if (!url || !out) throw new Error('usage: capture-media.ts shoot <url> <raw dir> [shot ...] [--port n] [--slow url]');
  mkdirSync(out, { recursive: true });
  const c: Ctx = { port, url, slowUrl, out, send: await connect(port) };
  for (const name of names.length ? names : Object.keys(SHOTS)) {
    const run = SHOTS[name];
    if (!run) throw new Error(`unknown shot ${name}`);
    process.stdout.write(`${name}\n`);
    await run(c);
  }
}

/** Which raw take becomes which listing file, the part of it kept (x, y, w, h; null keeps all) and its palette size. */
const PICKS: Record<string, { readonly from: string; readonly crop: readonly [number, number, number, number] | null; readonly colors?: number }> = {
  'office-day': { from: 'day-5', crop: null, colors: 128 },
  'office-night': { from: 'night-1', crop: null, colors: 128 },
  weather: { from: 'weather-1', crop: [0, 230, 1280, 570], colors: 128 },
  scene: { from: 'scene', crop: [250, 50, 800, 510] },
  follow: { from: 'follow', crop: null },
  roster: { from: 'roster', crop: null },
  editor: { from: 'editor', crop: null },
  'editor-templates': { from: 'templates', crop: [200, 166, 880, 512] },
  'boss-talk': { from: 'boss-talk-0', crop: [240, 180, 800, 500] },
  dog: { from: 'dog-1', crop: [320, 230, 640, 400] },
};

function ffmpeg(args: string[]): void {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.error || r.status !== 0) throw new Error(`ffmpeg failed (${r.error?.message ?? r.status}); is it on PATH?`);
}

/** One 256-colour palette per image, nearest colour (no dither), maximum PNG compression. */
function encodePng(src: string, dst: string, crop: readonly number[] | null, colors = 256): void {
  const cut = crop ? `crop=${crop[2]}:${crop[3]}:${crop[0]}:${crop[1]},` : '';
  ffmpeg(['-i', src, '-vf', `${cut}split[a][b];[a]palettegen=max_colors=${colors}:reserve_transparent=0[p];[b][p]paletteuse=dither=none`, '-pix_fmt', 'pal8', '-compression_level', '100', '-pred', 'mixed', dst]);
}

/** The hero: frames resampled to a steady rate, a shared palette from the frame differences, delta frames. */
function encodeGif(raw: string, dst: string, times: readonly number[]): void {
  const seq = join(raw, 'hero', 'seq');
  rmSync(seq, { recursive: true, force: true });
  mkdirSync(seq);
  const count = HERO.fps * HERO.seconds;
  const [x, y, w, h] = HERO.trim;
  for (let n = 0; n < count; n++) {
    const at = n / HERO.fps;
    const i = times.reduce((best, t, k) => (Math.abs(t - at) < Math.abs(times[best]! - at) ? k : best), 0);
    copyFileSync(join(raw, 'hero', `r${String(i).padStart(4, '0')}.png`), join(seq, `s${String(n).padStart(3, '0')}.png`));
  }
  ffmpeg(['-framerate', String(HERO.fps), '-i', join(seq, 's%03d.png'), '-vf', `crop=${w}:${h}:${x}:${y},split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, '-loop', '0', dst]);
}

function encode(argv: string[]): void {
  const [raw, media] = argv;
  if (!raw || !media) throw new Error('usage: capture-media.ts encode <raw dir> <media dir>');
  for (const [name, pick] of Object.entries(PICKS)) encodePng(join(raw, `${pick.from}.png`), join(media, `${name}.png`), pick.crop, pick.colors);
  const times = JSON.parse(readFileSync(join(raw, 'hero', 'times.json'), 'utf8')) as number[];
  encodeGif(raw, join(media, 'hero.gif'), times);
  let total = 0;
  for (const f of readdirSync(media)) {
    const size = statSync(join(media, f)).size;
    total += size;
    process.stdout.write(`${f.padEnd(22)} ${(size / 1024).toFixed(0).padStart(5)} KB\n`);
  }
  process.stdout.write(`${'total'.padEnd(22)} ${(total / 1024).toFixed(0).padStart(5)} KB\n`);
}

const [cmd, ...rest] = process.argv.slice(2);
(cmd === 'shoot' ? shoot(rest) : Promise.resolve(cmd === 'encode' ? encode(rest) : (() => { throw new Error('usage: capture-media.ts shoot|encode ...'); })()))
  .then(() => process.exit(0))
  .catch((e: unknown) => {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(1);
  });
