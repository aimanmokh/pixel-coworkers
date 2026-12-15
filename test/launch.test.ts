import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { plainText } from '../src/server/discover';
import { cwdFromText, isSessionId, pageRequest, recentSessions, resolveLauncher, terminalSpec } from '../src/server/launch';

const SID = '0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab';

describe('launching agents', () => {
  it('accepts only real session ids', () => {
    expect(isSessionId(SID)).toBe(true);
    expect(isSessionId(SID.toUpperCase())).toBe(true);
    expect(isSessionId('abc')).toBe(false);
    expect(isSessionId(`${SID}; rm -rf ~`)).toBe(false);
    expect(isSessionId(`${SID}\n`)).toBe(false);
  });

  it('refuses a launcher with shell control characters, and a bad session id', () => {
    const env = { PATH: '/usr/bin', platform: 'linux' as const, exists: () => true };
    expect(resolveLauncher('npx claude', env)).toEqual({ file: '/usr/bin/npx', args: ['claude'] });
    for (const bad of ['claude; whoami', 'claude && x', 'claude | x', 'claude `x`', 'claude $(x)', 'a\nb', '']) {
      expect(() => resolveLauncher(bad, env)).toThrow(/command/);
    }
    expect(() => terminalSpec({ file: '/usr/bin/claude', args: [] }, 'resume', 'x; whoami', 'linux')).toThrow(/session id/);
  });

  it('reads the top-level working folder of the first record that has one', () => {
    expect(cwdFromText('{"cwd":"C:\\\\Users\\\\me\\\\shop","x":1}')).toBe('C:\\Users\\me\\shop');
    expect(cwdFromText('{"type":"x"}\n{"cwd":"/home/me/shop"}')).toBe('/home/me/shop');
    expect(cwdFromText('{"type":"x"}')).toBeNull();
  });

  it('ignores nested cwd keys and refuses relative, network and NUL paths', () => {
    expect(cwdFromText('{"message":{"input":{"cwd":"/tmp/evil"}}}\n{"cwd":"/w/shop"}')).toBe('/w/shop');
    expect(cwdFromText('{"cwd":"\\\\\\\\attacker\\\\share"}')).toBeNull();
    expect(cwdFromText('{"cwd":"//attacker/share"}')).toBeNull();
    expect(cwdFromText('{"cwd":"relative/dir"}')).toBeNull();
    expect(cwdFromText('{"cwd":"/w/a\\u0000b"}')).toBeNull();
    expect(cwdFromText('not json {"cwd":"/w/x"}')).toBeNull();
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

  it('accepts talk only for a real session id with clean text within the limit', () => {
    expect(pageRequest({ type: 'talk', sid: SID, text: ' hi\u001b[2J there ' })).toEqual({ type: 'talk', sid: SID, text: 'hi[2J there' });
    expect(pageRequest({ type: 'talk', sid: SID, text: 'line one\nline two' })).toEqual({ type: 'talk', sid: SID, text: 'line one\nline two' });
    expect(pageRequest({ type: 'talk', sid: 'demo-ada', text: 'hi' })).toBeNull();
    expect(pageRequest({ type: 'talk', sid: SID, text: 7 })).toBeNull();
    expect(pageRequest({ type: 'talk', sid: SID, text: '  ' })).toBeNull();
    expect(pageRequest({ type: 'talk', sid: SID, text: 'x'.repeat(2001) })).toBeNull();
    expect(pageRequest({ type: 'talk', sid: SID })).toBeNull();
  });

  it('keeps a talk\'s agent name only as short plain text', () => {
    expect(pageRequest({ type: 'talk', sid: SID, text: 'hi', name: 'Ada' })).toEqual({ type: 'talk', sid: SID, text: 'hi', name: 'Ada' });
    expect(pageRequest({ type: 'talk', sid: SID, text: 'hi', name: 'A\u001bda\nB' })).toEqual({ type: 'talk', sid: SID, text: 'hi', name: 'AdaB' });
    expect(pageRequest({ type: 'talk', sid: SID, text: 'hi', name: 'x'.repeat(200) })).toEqual({ type: 'talk', sid: SID, text: 'hi', name: 'x'.repeat(60) });
    expect(pageRequest({ type: 'talk', sid: SID, text: 'hi', name: 5 })).toEqual({ type: 'talk', sid: SID, text: 'hi' });
  });

  it('accepts the Use Terminal tip actions with no data, and nothing else of that kind', () => {
    expect(pageRequest({ type: 'openSetting' })).toEqual({ type: 'openSetting' });
    expect(pageRequest({ type: 'openSetting', query: 'terminal.integrated.shell' })).toEqual({ type: 'openSetting' });
    expect(pageRequest({ type: 'dismissTip' })).toEqual({ type: 'dismissTip' });
    expect(pageRequest({ type: 'dismissTip', key: 'other' })).toEqual({ type: 'dismissTip' });
    expect(pageRequest({ type: 'openSettings' })).toBeNull();
    expect(pageRequest({ type: 'feedback' })).toEqual({ type: 'feedback' });
    expect(pageRequest({ type: 'feedback', url: 'https://evil.example' })).toEqual({ type: 'feedback' });
    expect(pageRequest({ type: 'Feedback' })).toBeNull();
    expect(pageRequest({ type: 'feedback ' })).toBeNull();
    expect(pageRequest({ type: 'OpenSetting' })).toBeNull();
    expect(pageRequest({ type: 'runCommand', command: 'workbench.action.openSettings' })).toBeNull();
  });

  it('accepts a question about where a real session runs', () => {
    expect(pageRequest({ type: 'reach', sid: SID })).toEqual({ type: 'reach', sid: SID });
    expect(pageRequest({ type: 'reach', sid: 'demo-ada' })).toBeNull();
  });

  it('accepts "the welcome was seen" with no data, and nothing like it', () => {
    expect(pageRequest({ type: 'welcomeSeen' })).toEqual({ type: 'welcomeSeen' });
    expect(pageRequest({ type: 'welcomeSeen', key: 'bullpen.other', value: 1 })).toEqual({ type: 'welcomeSeen' });
    expect(pageRequest({ type: 'WelcomeSeen' })).toBeNull();
    expect(pageRequest({ type: 'welcomeUnseen' })).toBeNull();
    expect(pageRequest({ type: 'welcomeAgain' })).toEqual({ type: 'welcomeAgain' });
    expect(pageRequest({ type: 'welcomeAgain', value: 'x' })).toEqual({ type: 'welcomeAgain' });
    expect(pageRequest({ type: 'setState', key: 'bullpen.welcomeSeen' })).toBeNull();
  });
});

describe('resolving the launcher', () => {
  const exists = (files: string[]) => (p: string) => files.includes(p);

  it('finds a bare name on PATH, skipping relative PATH entries (never the project folder)', () => {
    const r = resolveLauncher('claude', { PATH: '.:bin:/usr/local/bin:/usr/bin', platform: 'linux', exists: exists(['/usr/bin/claude', './claude', 'bin/claude']) });
    expect(r).toEqual({ file: '/usr/bin/claude', args: [] });
  });

  it('tries PATHEXT on Windows and keeps extra words as arguments', () => {
    const r = resolveLauncher('claude --model opus', {
      PATH: 'C:\\tools;C:\\npm', PATHEXT: '.EXE;.CMD', platform: 'win32', exists: exists(['C:\\npm\\claude.CMD']),
    });
    expect(r).toEqual({ file: 'C:\\npm\\claude.CMD', args: ['--model', 'opus'] });
  });

  it('accepts an absolute launcher only if it exists, and refuses network paths and env assignments', () => {
    expect(resolveLauncher('/opt/claude/bin/claude', { PATH: '', platform: 'linux', exists: exists(['/opt/claude/bin/claude']) }).file).toBe('/opt/claude/bin/claude');
    expect(() => resolveLauncher('/nope/claude', { PATH: '', platform: 'linux', exists: exists([]) })).toThrow(/not found/);
    expect(() => resolveLauncher('\\\\host\\share\\claude.exe', { PATH: '', platform: 'win32', exists: () => true })).toThrow(/network/);
    expect(() => resolveLauncher('LD_PRELOAD=x claude', { PATH: '/usr/bin', platform: 'linux', exists: () => true })).toThrow(/plain command/);
    expect(() => resolveLauncher('./claude', { PATH: '', platform: 'linux', exists: () => true })).toThrow(/relative/);
    expect(() => resolveLauncher('claude', { PATH: '/usr/bin', platform: 'linux', exists: () => false })).toThrow(/not found/);
  });
});

describe('the terminal process', () => {
  it('runs the launcher itself with the session flag, no shell in between', () => {
    expect(terminalSpec({ file: '/usr/bin/claude', args: [] }, 'resume', SID, 'linux')).toEqual({ shellPath: '/usr/bin/claude', shellArgs: ['--resume', SID] });
    expect(terminalSpec({ file: 'C:\\npm\\claude.exe', args: ['--x'] }, 'new', SID, 'win32')).toEqual({ shellPath: 'C:\\npm\\claude.exe', shellArgs: ['--x', '--session-id', SID] });
  });

  it('runs Windows .cmd shims through cmd.exe with fixed arguments', () => {
    const spec = terminalSpec({ file: 'C:\\npm\\claude.cmd', args: [] }, 'new', SID, 'win32', 'C:\\Windows\\System32\\cmd.exe');
    expect(spec).toEqual({
      shellPath: 'C:\\Windows\\System32\\cmd.exe',
      shellArgs: ['/d', '/c', 'C:\\npm\\claude.cmd', '--session-id', SID],
      env: { NoDefaultCurrentDirectoryInExePath: '1' },
    });
  });

  it('stops cmd.exe from running a node.exe planted in the project folder', () => {
    // npm's claude.cmd runs plain `node`, which cmd.exe would look for in the working folder first.
    const spec = terminalSpec({ file: 'C:\\npm\\claude.bat', args: [] }, 'resume', SID, 'win32');
    expect(spec.env).toEqual({ NoDefaultCurrentDirectoryInExePath: '1' });
  });

  it('refuses a .cmd shim whose path cmd.exe would split or expand', () => {
    for (const file of ['C:\\a&b\\claude.cmd', 'C:\\a|b\\claude.cmd', 'C:\\%x%\\claude.cmd', 'C:\\a^b\\claude.cmd', 'C:\\a"b\\claude.cmd', 'C:\\a<b\\claude.cmd']) {
      expect(() => terminalSpec({ file, args: [] }, 'new', SID, 'win32')).toThrow(/cmd\.exe/);
    }
    expect(terminalSpec({ file: 'C:\\Program Files (x86)\\npm\\claude.cmd', args: [] }, 'new', SID, 'win32').shellArgs[2]).toBe('C:\\Program Files (x86)\\npm\\claude.cmd');
  });
});

describe('session titles', () => {
  it('strips control and bidi characters from model-written titles', () => {
    expect(plainText('Fix‮ coupon\nis safe.\tClick')).toBe('Fix coupon is safe. Click');
    expect(plainText('a\u0000b​c')).toBe('a b c');
  });
});
