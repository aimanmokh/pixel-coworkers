/**
 * Captures the raw frames for the store hero GIF from a running demo (make-hero-gif.ts assembles them).
 *
 * Headless Chromium draws this canvas at only a few frames a second, so the page's clock is slowed
 * SLOW times (Date, performance.now, requestAnimationFrame, timers): every captured frame is then a
 * small step of app time and the GIF plays smoothly. Run the demo server at --speed 1.8/SLOW so the
 * replay keeps pace with the slowed page (1.8 also squeezes the hire and the raised hand into ~14 s).
 *
 * It waits for the raised hand of one loop to clear, reloads with a time-lapsed evening (a day in
 * 6 minutes, starting so the hire lands near 18:00), then records until the next hand goes up.
 *   tsx scripts/capture-hero.ts <demo url with token> <out dir> [app seconds=22]
 * Needs a headless Chromium with --remote-debugging-port=9333.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { connect, noWelcome, openTab, pressKey, sleep, type Send } from './cdp-drive';

const PORT = 9333;
const VIEW = { w: 1280, h: 800 };
const SLOW = 8;
/** A day in 6 minutes: one (app) second is 1/15 of a scene hour, a gentle sunset over the take. */
const SPEED = 'day6';
const HOURS_PER_SECOND = 24 / 360;
const HIRE_HOUR = 18;
/** App seconds from a hand being cleared to the next loop's hire (measured on the demo at speed 1.8). */
const CLEAR_TO_HIRE_S = 8.6;

/** Installed before the app's scripts: app time runs SLOW times slower than wall time. */
const SLOW_CLOCK = `(() => {
  const K = ${SLOW};
  const pNow = performance.now.bind(performance);
  const p0 = pNow();
  const RealDate = Date;
  const d0 = RealDate.now();
  const now = () => d0 + (RealDate.now() - d0) / K;
  performance.now = () => p0 + (pNow() - p0) / K;
  class SlowDate extends RealDate {
    constructor(...a) { a.length ? super(...a) : super(now()); }
    static now() { return now(); }
  }
  window.Date = SlowDate;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => cb(p0 + (t - p0) / K));
  const st = window.setTimeout.bind(window);
  const si = window.setInterval.bind(window);
  window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) * K, ...a);
  window.setInterval = (f, ms, ...a) => si(f, (ms || 0) * K, ...a);
})();`;

const evaluate = async <T>(send: Send, expression: string): Promise<T> =>
  ((await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result as { value: T }).value;

const STATE = `[performance.now() / 1000,
  document.querySelector('.team-toggle')?.textContent ?? '',
  (document.querySelector('.needs-banner')?.getBoundingClientRect().width ?? 0) > 0]`;
type State = [number, string, boolean];

async function waitFor(send: Send, test: (s: State) => boolean): Promise<void> {
  while (!test(await evaluate<State>(send, STATE))) await sleep(250);
}

async function reloadForTake(send: Send): Promise<void> {
  const hour = Math.round((HIRE_HOUR - CLEAR_TO_HIRE_S * HOURS_PER_SECOND) * 4) / 4;
  const scene = { time: hour, weather: 'clear', season: 'spring', speed: SPEED, bubbles: 'always' };
  await evaluate(send, `localStorage.setItem('bullpen.scene', ${JSON.stringify(JSON.stringify(scene))}); location.reload()`);
  await sleep(4000);
  await evaluate(send, "document.querySelector('.side-toggle')?.textContent?.includes('Hide') && document.querySelector('.side-toggle').click()");
  await sleep(500);
  await pressKey(send, '0');
}

async function main(): Promise<void> {
  const [url, out, secondsArg] = process.argv.slice(2);
  if (!url || !out) throw new Error('usage: capture-hero.ts <url> <outDir> [app seconds]');
  const seconds = Number(secondsArg ?? 22);
  mkdirSync(out, { recursive: true });
  await openTab(PORT, VIEW.w, VIEW.h, 'about:blank');
  const send = await connect(PORT);
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: SLOW_CLOCK });
  await send('Page.navigate', { url: noWelcome(url) });
  await sleep(6000);
  process.stdout.write('waiting for a raised hand to clear\n');
  await waitFor(send, (s) => s[2]);
  await waitFor(send, (s) => !s[2]);
  await reloadForTake(send);
  const states: (State & { file?: string })[] = [];
  const start = (await evaluate<State>(send, STATE))[0];
  for (let i = 0; ; i++) {
    const file = `f${String(i).padStart(4, '0')}.png`;
    const before = await evaluate<State>(send, STATE);
    const r = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(out, file), Buffer.from(String(r.data), 'base64'));
    states.push([before[0] - start, before[1], before[2]]);
    if (before[0] - start > seconds) break;
  }
  writeFileSync(join(out, 'frames.json'), JSON.stringify(states));
  process.stdout.write(`${states.length} frames over ${seconds} app seconds\n`);
  process.exit(0);
}

main().catch((e: unknown) => {
  process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
