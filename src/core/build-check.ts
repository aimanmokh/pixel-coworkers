/**
 * Is a shell command a real test or build (one worth walking to the build board for)? Pure, so it
 * is tested without a browser. The command is split into its chained parts (&&, ||, ;, |); a part
 * counts when its first program, past env vars, `env`/`time`/`sudo` and runners such as npx, is a
 * test runner or compiler, or a toolchain called with its test or build subcommand. Navigation,
 * inspection, git and installs never count, so `cd tests` or `git log --grep test` stay at the desk.
 */

/** Programs that test or build whatever their arguments. */
const ALWAYS = new Set([
  'vitest', 'jest', 'mocha', 'pytest', 'phpunit', 'tsc', 'make', 'gmake', 'ninja', 'gradle', 'gradlew', 'mvn', 'mvnw',
  'ctest', 'rspec', 'tox', 'nox', 'ava', 'karma', 'jasmine', 'cypress', 'webpack', 'msbuild', 'xcodebuild',
]);

/** Toolchains whose subcommand decides. */
const SUBCOMMANDS: Readonly<Record<string, ReadonlySet<string>>> = {
  go: new Set(['test', 'build', 'vet']),
  cargo: new Set(['test', 'build', 'check', 'nextest', 'bench']),
  dotnet: new Set(['test', 'build']),
  vite: new Set(['build']),
  deno: new Set(['test']),
  swift: new Set(['build', 'test']),
  bazel: new Set(['build', 'test']),
  playwright: new Set(['test']),
  cmake: new Set(['--build']),
};

const PACKAGE_MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun']);
/** Package scripts that test, build or type-check: `test`, `test:unit`, `build-prod`, `typecheck`. */
const SCRIPT = /^(test|build|typecheck|type-check|t)([:\-_.].*)?$/;
/** Words that only hand on to the next program. */
const PASS_THROUGH = new Set(['env', 'time', 'sudo', 'npx', 'bunx', 'command', 'nice']);
/** Two-word runners: `pnpm exec jest`, `npm exec vitest`, `yarn dlx tsc`, `uv run pytest`, `poetry run pytest`. */
const RUNNERS = new Set(['pnpm exec', 'pnpm dlx', 'npm exec', 'yarn dlx', 'yarn exec', 'uv run', 'poetry run']);

export function isBuildCheck(command: string): boolean {
  return parts(command).some((words) => partIsBuild(program(words)));
}

/** The command's chained parts, each as words. */
function parts(command: string): string[][] {
  const text = command.replace(/^\s*\$\s*/, '');
  return text
    .split(/&&|\|\||[;|\n]/)
    .map((p) => p.replace(/[()]/g, ' ').trim().split(/\s+/).filter(Boolean))
    .filter((w) => w.length > 0);
}

/** The words from the real program on: past env vars and pass-through runners. */
function program(words: readonly string[]): string[] {
  let i = 0;
  while (i < words.length) {
    const w = words[i]!;
    const two = `${name(w)} ${words[i + 1] ?? ''}`;
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w) || PASS_THROUGH.has(name(w))) i += 1;
    else if (RUNNERS.has(two)) i += 2;
    else if (w.startsWith('-') && i > 0 && PASS_THROUGH.has(name(words[i - 1]!))) i += 1;
    else break;
  }
  return words.slice(i);
}

/** A program's bare name: no path, no Windows extension. */
function name(word: string): string {
  return (word.split(/[\\/]/).pop() ?? word).replace(/\.(exe|cmd|bat|ps1)$/i, '').toLowerCase();
}

function partIsBuild(words: readonly string[]): boolean {
  const [first, second = '', third = ''] = words;
  if (first === undefined) return false;
  const prog = name(first);
  if (ALWAYS.has(prog)) return true;
  if (PACKAGE_MANAGERS.has(prog)) return packageScript(second, third);
  if (/^python\d*(\.\d+)?$/.test(prog)) return second === '-m' && (third === 'pytest' || third === 'unittest');
  return SUBCOMMANDS[prog]?.has(second) ?? false;
}

/** `npm test`, `npm run build`, `pnpm test:unit`, `yarn typecheck`; `bun test` too. */
function packageScript(sub: string, script: string): boolean {
  if (sub === 'run' || sub === 'run-script') return SCRIPT.test(script) && script !== 't';
  return SCRIPT.test(sub);
}
