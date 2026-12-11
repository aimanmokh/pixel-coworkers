import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listSubagentFiles, projectFromText, titleFromText } from '../src/server/discover';

describe('listSubagentFiles', () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'bullpen-sub-'));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('finds subagent transcripts (including inside workflows) with their meta', async () => {
    const subs = join(root, 'sess1', 'subagents');
    mkdirSync(join(subs, 'workflows', 'wf_1'), { recursive: true });
    writeFileSync(join(subs, 'agent-a1.jsonl'), '');
    writeFileSync(join(subs, 'agent-a1.meta.json'), JSON.stringify({ agentType: 'Explore', description: 'Map the repo' }));
    writeFileSync(join(subs, 'workflows', 'wf_1', 'agent-b2.jsonl'), '');
    writeFileSync(join(subs, 'notes.txt'), '');

    const found = (await listSubagentFiles(join(root, 'sess1'))).sort((a, b) => a.agentId.localeCompare(b.agentId));
    expect(found.map((f) => [f.agentId, f.role, f.label])).toEqual([
      ['a1', 'Explore', 'Map the repo'],
      ['b2', 'agent', 'subagent'],
    ]);
  });

  it('returns nothing when the session has no subagents folder', async () => {
    expect(await listSubagentFiles(join(root, 'missing'))).toEqual([]);
  });
});

describe('projectFromText', () => {
  it('uses the cwd basename, unescaping Windows paths', () => {
    expect(projectFromText('{"cwd":"C:\\\\work\\\\shop-api"}')).toBe('shop-api');
    expect(projectFromText('nothing here')).toBeNull();
  });

  it('prefers the folder the session started in over later cd', () => {
    const text = '{"cwd":"/w/bosan"}\n{"cwd":"/w/bosan/bullpen/extension"}';
    expect(projectFromText(text, 'first')).toBe('bosan');
    expect(projectFromText(text, 'last')).toBe('extension');
  });

  it('takes the latest session title', () => {
    const text = '{"type":"ai-title","aiTitle":"Old name"}\n{"type":"ai-title","aiTitle":"Klon Pixel Agents lebih baik"}';
    expect(titleFromText(text)).toBe('Klon Pixel Agents lebih baik');
    expect(titleFromText('{}')).toBeNull();
  });
});
