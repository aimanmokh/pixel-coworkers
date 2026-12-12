import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cwdFromText, isSessionId, launchCommand, pageRequest, recentSessions } from '../src/server/launch';

const SID = '0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab';

describe('launching agents', () => {
  it('accepts only real session ids', () => {
    expect(isSessionId(SID)).toBe(true);
    expect(isSessionId(SID.toUpperCase())).toBe(true);
    expect(isSessionId('abc')).toBe(false);
    expect(isSessionId(`${SID}; rm -rf ~`)).toBe(false);
    expect(isSessionId(`${SID}\n`)).toBe(false);
  });

  it('builds the new and resume commands from a validated id only', () => {
    expect(launchCommand('claude', 'new', SID)).toBe(`claude --session-id ${SID}`);
    expect(launchCommand('claude', 'resume', SID)).toBe(`claude --resume ${SID}`);
    expect(() => launchCommand('claude', 'resume', 'x; whoami')).toThrow(/session id/);
  });

  it('refuses a launcher with shell control characters', () => {
    expect(launchCommand('npx claude', 'new', SID)).toBe(`npx claude --session-id ${SID}`);
    for (const bad of ['claude; whoami', 'claude && x', 'claude | x', 'claude `x`', 'claude $(x)', 'a\nb', '']) {
      expect(() => launchCommand(bad, 'new', SID)).toThrow(/command/);
    }
  });

  it('reads the working folder from transcript text, unescaping Windows paths', () => {
    expect(cwdFromText('{"cwd":"C:\\\\Users\\\\me\\\\shop","x":1}')).toBe('C:\\Users\\me\\shop');
    expect(cwdFromText('{"cwd":"/home/me/shop"}')).toBe('/home/me/shop');
    expect(cwdFromText('{"type":"x"}')).toBeNull();
  });
});

describe('recent sessions', () => {
  it('lists recent top-level sessions, newest first, with folder and title', async () => {
    const root = await mkdtemp(join(tmpdir(), 'bullpen-recent-'));
    try {
      const write = async (slug: string, sid: string, cwd: string, ageMs: number, extra = ''): Promise<void> => {
        await mkdir(join(root, slug), { recursive: true });
        const path = join(root, slug, `${sid}.jsonl`);
        await writeFile(path, `${JSON.stringify({ type: 'user', sessionId: sid, cwd, message: { content: 'hi' } })}\n${extra}`);
        const t = (Date.now() - ageMs) / 1000;
        await utimes(path, t, t);
      };
      const other = SID.replace('0f6c', '1f6c');
      await write('-w-shop', SID, '/w/shop', 60_000, `${JSON.stringify({ type: 'ai-title', aiTitle: 'Fix coupon total' })}\n`);
      await write('-w-blog', other, '/w/blog', 5_000);
      await write('-w-old', SID.replace('0f6c', '2f6c'), '/w/old', 30 * 86_400_000);
      await write('-w-bad', 'not-a-session', '/w/bad', 1_000);
      const list = await recentSessions(root, 7 * 86_400_000);
      expect(list.map((s) => s.sid)).toEqual([other, SID]);
      expect(list[1]).toMatchObject({ cwd: '/w/shop', project: 'shop' });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

describe('requests from the office page', () => {
  it('accepts only the two known requests, with a real session id', () => {
    expect(pageRequest({ type: 'newAgent' })).toEqual({ type: 'newAgent' });
    expect(pageRequest({ type: 'openTerminal', sid: SID })).toEqual({ type: 'openTerminal', sid: SID });
    expect(pageRequest({ type: 'openTerminal', sid: 'demo-shop-api' })).toBeNull();
    expect(pageRequest({ type: 'run', command: 'whoami' })).toBeNull();
    expect(pageRequest('newAgent')).toBeNull();
    expect(pageRequest(null)).toBeNull();
  });
});
