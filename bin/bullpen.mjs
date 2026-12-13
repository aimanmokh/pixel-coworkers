#!/usr/bin/env node
// Runs the Pixel Coworkers CLI from source through tsx, so `npx bullpen` / `npm link` work without a separate build step.
import { register } from 'tsx/esm/api';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

register();
const root = dirname(dirname(fileURLToPath(import.meta.url)));
await import(pathToFileURL(join(root, 'src', 'server', 'cli.ts')).href);
