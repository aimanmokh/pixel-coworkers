import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FileTailer } from '../src/server/tailer';

describe('FileTailer', () => {
  let dir: string;
  let file: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'bullpen-'));
    file = join(dir, 's.jsonl');
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('starts at the end and only emits new complete lines', async () => {
    writeFileSync(file, '{"old":1}\n');
    const lines: string[] = [];
    const t = await FileTailer.atEnd(file, (l) => lines.push(l));

    appendFileSync(file, '{"a":1}\n{"b":');
    await t.poll();
    expect(lines).toEqual(['{"a":1}']);

    appendFileSync(file, '2}\n');
    await t.poll();
    expect(lines).toEqual(['{"a":1}', '{"b":2}']);
  });

  it('keeps multi-byte characters intact across reads', async () => {
    writeFileSync(file, '');
    const lines: string[] = [];
    const t = await FileTailer.atEnd(file, (l) => lines.push(l));
    const buf = Buffer.from('{"t":"kopi ☕"}\n', 'utf8');
    const cut = buf.indexOf(0xe2) + 1;
    appendFileSync(file, buf.subarray(0, cut));
    await t.poll();
    appendFileSync(file, buf.subarray(cut));
    await t.poll();
    expect(lines).toEqual(['{"t":"kopi ☕"}']);
  });

  it('restarts from zero when the file shrinks', async () => {
    writeFileSync(file, '{"x":1}\n{"x":2}\n');
    const lines: string[] = [];
    const t = await FileTailer.atEnd(file, (l) => lines.push(l));
    writeFileSync(file, '{"y":1}\n');
    await t.poll();
    expect(lines).toEqual(['{"y":1}']);
  });

  it('resumes exactly where a previous tailer stopped, mid-line included, without replaying', async () => {
    writeFileSync(file, '{"old":1}\n');
    const first: string[] = [];
    const a = await FileTailer.atEnd(file, (l) => first.push(l));
    appendFileSync(file, '{"a":1}\n{"b":');
    await a.poll();
    const resumeAt = a.position();

    appendFileSync(file, '2}\n{"c":3}\n');
    const second: string[] = [];
    const b = FileTailer.at(file, resumeAt, (l) => second.push(l));
    await b.poll();
    expect(first).toEqual(['{"a":1}']);
    expect(second).toEqual(['{"b":2}', '{"c":3}']);
  });

  it('reports a position at the start of an unfinished line, even mid multi-byte character', async () => {
    writeFileSync(file, '');
    const t = await FileTailer.atEnd(file, () => undefined);
    const e = Buffer.from('é', 'utf8');
    appendFileSync(file, Buffer.concat([Buffer.from('{"a":1}\n{"b":"'), e.subarray(0, 1)]));
    await t.poll();
    expect(t.position()).toBe(Buffer.byteLength('{"a":1}\n'));
  });
});
