import { describe, expect, it } from 'vitest';
import { isBuildCheck } from '../src/core/build-check';

const yes = (cmd: string): void => expect(isBuildCheck(cmd), cmd).toBe(true);
const no = (cmd: string): void => expect(isBuildCheck(cmd), cmd).toBe(false);

describe('isBuildCheck: real test and build commands', () => {
  it('knows package-manager test and build scripts', () => {
    for (const pm of ['npm', 'pnpm', 'yarn', 'bun']) {
      yes(`${pm} test`);
      yes(`${pm} run test`);
      yes(`${pm} run build`);
      yes(`${pm} run test:unit -- --watch=false`);
    }
    yes('npm t');
    yes('pnpm build');
    yes('yarn typecheck');
    yes('npm run build:prod');
  });

  it('knows test runners and compilers called directly', () => {
    for (const cmd of ['vitest run', 'jest --ci', 'pytest -q tests/', 'mocha', 'phpunit', 'tsc --noEmit', 'make', 'make all', 'gradle build', './gradlew test', 'mvn package', 'ctest', 'rspec', 'tox']) yes(cmd);
  });

  it('knows language toolchains by their subcommand', () => {
    for (const cmd of ['go test ./...', 'go build ./cmd/x', 'go vet ./...', 'cargo test', 'cargo build --release', 'cargo check', 'dotnet test', 'dotnet build', 'vite build', 'deno test', 'swift build', 'bazel test //...', 'python -m pytest', 'python3 -m unittest']) yes(cmd);
  });

  it('looks through npx, env vars, leading cd chains and the label prefix', () => {
    yes('npx vitest run --maxWorkers=4');
    yes('npx tsc --noEmit');
    yes('pnpm exec jest');
    yes('CI=1 NODE_ENV=test npm test');
    yes('env CI=true pytest');
    yes('cd packages/web && npm run build');
    yes('cd /repo && cd sub; cargo test');
    yes('$ npx vitest run');
    yes('(cd app && go test ./...)');
    yes('npx vitest run 2>&1 | tail -20');
    yes('node_modules/.bin/vitest run');
  });
});

describe('isBuildCheck: plain commands stay at the desk', () => {
  it('ignores navigation, inspection and git', () => {
    for (const cmd of ['cd tests', 'ls -la test/', 'pwd', 'git status', 'git log --grep test', 'git diff HEAD~1', 'cat build.log', 'echo npm test', 'grep -rn "test" src', 'find . -name "*.test.ts"', 'rg build', 'head -5 Makefile']) no(cmd);
  });

  it('ignores installs, dev servers and other scripts', () => {
    for (const cmd of ['npm install', 'npm ci', 'npm run dev', 'pnpm start', 'yarn lint', 'npx prettier --write .', 'go mod tidy', 'cargo fmt', 'dotnet run', 'node --import tsx src/server/cli.ts', 'python script.py', 'docker compose up']) no(cmd);
  });

  it('ignores empty input and a lone cd chain', () => {
    no('');
    no('$ ');
    no('cd a && cd b');
    no('FOO=1');
  });
});
