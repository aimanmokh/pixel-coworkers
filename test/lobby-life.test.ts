import { describe, expect, it } from 'vitest';
import type { AgentEvent } from '../src/core/types';
import { hostOf, isTestRun, LobbyLife, type Who } from '../src/web/lobby-life';

const lead: Who = { lead: 'L1', helper: false };
const helperOf = (parent: string): Who => ({ lead: parent, helper: true });
const base = { sid: 'L1', ts: 0 };
const start = (id: string, kind: Extract<AgentEvent, { t: 'tool_start' }>['kind'], label = '', tool = 'Bash'): AgentEvent => ({ ...base, t: 'tool_start', id, tool, kind, label, lines: [] });
const end = (id: string, ok: boolean, denied = false): AgentEvent => ({ ...base, t: 'tool_end', id, ok, output: [], ...(denied ? { denied } : {}) });

describe('lobby life: what the lobby, mail room and lounge remember', () => {
  it('piles a parcel per helper out and takes it away when the helper is done', () => {
    const life = new LobbyLife();
    life.push({ t: 'subagent_start', sid: 'H1', ts: 0, parent: 'L1', label: 'a', role: 'Explore' }, 0, helperOf('L1'), true);
    life.push({ t: 'subagent_start', sid: 'H2', ts: 0, parent: 'L1', label: 'b', role: 'Plan' }, 0, helperOf('L1'), true);
    expect(life.view(0).helpersOut).toBe(2);
    life.push({ t: 'turn_end', sid: 'H1', ts: 0 }, 10, helperOf('L1'), true);
    expect(life.view(10).helpersOut).toBe(1);
    life.push({ t: 'session_end', sid: 'H2', ts: 0 }, 20, helperOf('L1'), true);
    expect(life.view(20).helpersOut).toBe(0);
  });

  it('shreds a sheet for each refused call, and only refused ones', () => {
    const life = new LobbyLife();
    life.push(start('a', 'bash'), 0, lead, true);
    life.push(end('a', false, true), 100, lead, true);
    life.push(start('b', 'bash'), 200, lead, true);
    life.push(end('b', false), 300, lead, true);
    const v = life.view(400);
    expect(v.shredded).toBe(1);
    expect(v.shredAt).toBe(100);
  });

  it('puts a letter in the lead pigeonhole for messages and mail-tool results, cleared at turn end', () => {
    const life = new LobbyLife();
    life.push({ ...base, t: 'notice', kind: 'peer', text: 'hi' }, 0, lead, true);
    life.push(start('m', 'mcp', 'gmail'), 10, helperOf('L1'), true);
    life.push(end('m', true), 20, helperOf('L1'), true);
    expect(life.view(30).letters.get('L1')).toBe(2);
    expect(life.view(30).cubbies).toEqual(['L1']);
    life.push({ ...base, t: 'turn_end' }, 40, lead, true);
    expect(life.view(50).letters.get('L1') ?? 0).toBe(0);
  });

  it('jams the copier when a publish fails, and marks a finished print', () => {
    const life = new LobbyLife();
    life.push(start('p', 'publish'), 0, lead, true);
    life.push(end('p', true), 100, lead, true);
    expect(life.view(200).printDoneAt).toBe(100);
    life.push(start('q', 'publish'), 300, lead, true);
    life.push(end('q', false), 400, lead, true);
    expect(life.view(500).jamAt).toBe(400);
  });

  it('remembers the last test run and how it went', () => {
    expect(isTestRun('npm test -- cart')).toBe(true);
    expect(isTestRun('$ npx vitest run')).toBe(true);
    expect(isTestRun('pytest -q')).toBe(true);
    expect(isTestRun('ls -la')).toBe(false);
    const life = new LobbyLife();
    life.push(start('t', 'bash', '$ npm test -- cart'), 0, lead, true);
    life.push(end('t', false), 50, lead, true);
    expect(life.view(60).lastTest).toEqual({ ok: false, at: 50 });
    life.push(start('u', 'bash', 'ls'), 70, lead, true);
    life.push(end('u', true), 80, lead, true);
    expect(life.view(90).lastTest).toEqual({ ok: false, at: 50 });
  });

  it('keeps the best run of clean calls today, broken by a real failure but not a refusal', () => {
    const life = new LobbyLife();
    for (let i = 0; i < 6; i++) {
      life.push(start(`s${i}`, 'read'), i * 10, lead, true);
      life.push(end(`s${i}`, true), i * 10 + 5, lead, true);
    }
    life.push(start('x', 'bash'), 100, lead, true);
    life.push(end('x', false, true), 105, lead, true);
    expect(life.view(110).streak).toBe(6);
    life.push(start('y', 'bash'), 120, lead, true);
    life.push(end('y', false), 125, lead, true);
    const v = life.view(130);
    expect(v.streak).toBe(0);
    expect(v.best).toBe(6);
    expect(v.recordAt).toBe(55);
  });

  it('rings the bell when the user writes, but not while replaying history', () => {
    const life = new LobbyLife();
    life.push({ ...base, t: 'prompt', text: 'go' }, 10, lead, false);
    expect(life.view(20).bellAt).toBeNull();
    life.push({ ...base, t: 'prompt', text: 'go' }, 30, lead, true);
    expect(life.view(40).bellAt).toBe(30);
  });

  it('shows the site a browser call is on', () => {
    expect(hostOf('Open https://www.example.com/pricing')).toBe('example.com');
    expect(hostOf('navigate docs.python.org')).toBe('docs.python.org');
    expect(hostOf('click the button')).toBeNull();
    const life = new LobbyLife();
    life.push(start('b', 'browser', 'navigate https://shop.test/cart', 'navigate'), 5, lead, true);
    expect(life.view(6).site).toEqual({ host: 'shop.test', at: 5 });
  });

  it('lists the session titles for the lobby ticker, newest first, and drops ended sessions', () => {
    const life = new LobbyLife();
    life.push({ ...base, t: 'title', title: 'Cart fix' }, 0, lead, true);
    life.push({ t: 'title', sid: 'L2', ts: 0, title: 'Pricing page' }, 1, { lead: 'L2', helper: false }, true);
    expect(life.view(2).titles).toEqual(['Pricing page', 'Cart fix']);
    life.push({ ...base, t: 'session_end' }, 3, lead, true);
    expect(life.view(4).titles).toEqual(['Pricing page']);
  });

  it('remembers when a place was last left, for the aftermath it leaves behind', () => {
    const life = new LobbyLife();
    life.observe(0, { pod: true, pingpong: false, sofa: false, kiosk: false });
    expect(life.view(1).left.pod).toBeNull();
    life.observe(100, { pod: false, pingpong: false, sofa: false, kiosk: false });
    expect(life.view(101).left.pod).toBe(100);
    life.observe(200, { pod: true, pingpong: false, sofa: false, kiosk: false });
    expect(life.view(201).left.pod).toBeNull();
  });
});
