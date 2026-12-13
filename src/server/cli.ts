import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installHooks, loadSecret, uninstallHooks } from './hooks';
import { startServer } from './server';
import { LiveSource, ReplaySource, type EventSource } from './sources';

interface Args {
  readonly port: number;
  readonly replay: string | null;
  readonly speed: number;
  readonly root: string;
  readonly open: boolean;
  /** The project whose office layout is shown first (--project <dir>). */
  readonly project: string | null;
}

const here = dirname(fileURLToPath(import.meta.url));
const projectDir = resolve(here, '../..');

function parseArgs(argv: readonly string[]): Args {
  const value = (flag: string): string | undefined => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const port = Number(value('--port') ?? 4317);
  const speed = Number(value('--speed') ?? 1);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`Invalid --port: ${value('--port')}`);
  if (!(speed > 0 && speed <= 50)) throw new Error(`Invalid --speed: ${value('--speed')}`);
  const demo = argv.includes('--demo') ? join(projectDir, 'fixtures', 'demo.jsonl') : null;
  return {
    port,
    speed,
    replay: value('--replay') ?? demo,
    root: value('--root') ?? join(homedir(), '.claude', 'projects'),
    open: !argv.includes('--no-open'),
    project: value('--project') ? resolve(value('--project')!) : null,
  };
}

function openBrowser(url: string): void {
  const [cmd, args] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '""', url]]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => undefined).unref();
}

const PORT_TRIES = 5;

async function startOnFreePort<T>(base: number, start: (port: number) => Promise<T>): Promise<T> {
  for (let i = 0; i < PORT_TRIES; i++) {
    try {
      const running = await start(base + i);
      if (i > 0) process.stderr.write(`[pixel-coworkers] port ${base} is busy, using ${base + i} (hooks only reach ${base})\n`);
      return running;
    } catch (e: unknown) {
      const busy = e instanceof Error && 'code' in e && e.code === 'EADDRINUSE';
      if (!busy || i === PORT_TRIES - 1) throw e;
    }
  }
  throw new Error('unreachable');
}

const HELP = `Pixel Coworkers - a living pixel office for your Claude Code sessions

Usage (the command is still called bullpen):
  bullpen                    watch your live sessions (opens the browser)
  bullpen --demo             replay the built-in demo
  bullpen --replay <file>    replay a transcript (.jsonl)
  bullpen install-hooks      opt in: instant "needs you" and "session closed" (notice-only hooks)
  bullpen uninstall-hooks    remove that hook again

Options: --port <n> (default 4317)  --speed <x>  --root <dir>  --project <dir>  --no-open
`;

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) return void process.stdout.write(HELP);
  const args = parseArgs(argv);
  if (argv[0] === 'install-hooks') return void process.stdout.write(`${await installHooks(args.port)}\n`);
  if (argv[0] === 'uninstall-hooks') return void process.stdout.write(`${await uninstallHooks()}\n`);
  const source: EventSource = args.replay ? new ReplaySource(resolve(args.replay), args.speed) : new LiveSource(args.root);
  const hookSecret = await loadSecret(false);
  const server = await startOnFreePort(args.port, (port) =>
    startServer({ port, webRoot: join(projectDir, 'dist', 'web'), source, hookSecret, reloadSecret: () => loadSecret(false), ...(args.project ? { project: args.project } : {}) }),
  );
  const what = args.replay ? `replaying ${args.replay}` : `watching ${args.root}`;
  process.stderr.write(`\n  Pixel Coworkers is open (${what})\n  ${server.url}\n\n`);
  if (args.open) openBrowser(server.url);
  process.on('SIGINT', () => {
    server.close();
    process.exit(0);
  });
}

main().catch((e: unknown) => {
  process.stderr.write(`[pixel-coworkers] ${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
