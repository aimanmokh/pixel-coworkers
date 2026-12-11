import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './server';
import { LiveSource, ReplaySource, type EventSource } from './sources';

interface Args {
  readonly port: number;
  readonly replay: string | null;
  readonly speed: number;
  readonly root: string;
  readonly open: boolean;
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
  };
}

function openBrowser(url: string): void {
  const [cmd, args] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '""', url]]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => undefined).unref();
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const source: EventSource = args.replay ? new ReplaySource(resolve(args.replay), args.speed) : new LiveSource(args.root);
  const server = await startServer({ port: args.port, webRoot: join(projectDir, 'dist', 'web'), source });
  const what = args.replay ? `replaying ${args.replay}` : `watching ${args.root}`;
  process.stderr.write(`\n  Bullpen is open (${what})\n  ${server.url}\n\n`);
  if (args.open) openBrowser(server.url);
  process.on('SIGINT', () => {
    server.close();
    process.exit(0);
  });
}

main().catch((e: unknown) => {
  process.stderr.write(`[bullpen] ${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
