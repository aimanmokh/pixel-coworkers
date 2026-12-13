import { describe, expect, it } from 'vitest';
import { DESKS, DOOR, SLOTS } from '../src/core/building';
import { inRoom } from '../src/web/seating';
import { statusText } from '../src/web/status-text';
import { officeSim, tool } from './helpers/office-sim';

/**
 * Agents are where their work is (docs/LIVING-OFFICE.md): the roster's words and the person on
 * screen agree. Desk work happens seated at the desk; walking errands say where they are headed
 * until they get there.
 */

const atTile = (a: { x: number; y: number }, b: { x: number; y: number }): boolean => a.x === b.x && a.y === b.y;

describe('status and place agree', () => {
  it('a lead who starts thinking in the lobby walks to the desk, says so, and thinks seated there', () => {
    const o = officeSim();
    const lead = o.lead('lead0', 0);
    o.run(0, 300);
    expect(inRoom('Lobby', lead.currentTile())).toBe(true);
    lead.push({ t: 'prompt', sid: 'lead0', ts: 300, text: 'fix the bug' }, 300);
    o.run(300, 600);
    expect(statusText(lead, false)).toBe('→ desk (reading your note)');
    o.run(600, 20_000);
    lead.push({ t: 'thinking', sid: 'lead0', ts: 20_000 }, 20_000);
    o.run(20_000, 21_000);
    expect(atTile(lead.currentTile(), DESKS[0]!.seat)).toBe(true);
    expect(lead.seated).toBe(true);
    expect(statusText(lead, false)).toBe('thinking');
  });

  it('writing code only once seated at the desk', () => {
    const o = officeSim();
    const lead = o.lead('lead0', 0);
    lead.push(tool('lead0', 'edit', 500, 'app.ts')[0], 500);
    let seenWritingAway = false;
    o.run(0, 16_000, () => {
      if (statusText(lead, false) === 'writing code' && !(lead.seated && atTile(lead.currentTile(), DESKS[0]!.seat))) seenWritingAway = true;
    });
    expect(seenWritingAway).toBe(false);
    expect(statusText(lead, false)).toBe('writing code');
  });

  it('a walking errand names the place, then the work once there', () => {
    const o = officeSim();
    const lead = o.lead('lead0', 0, true);
    lead.push(tool('lead0', 'bash', 100, 'npm run build')[0], 100);
    o.run(0, 300);
    expect(statusText(lead, false)).toBe('→ server room (running a command)');
    o.run(300, 12_000);
    expect(SLOTS.racks!.some((s) => atTile(s, lead.currentTile()))).toBe(true);
    expect(statusText(lead, false)).toBe('running a command');
  });

  it('a helper thinking works from their own place, never the lobby', () => {
    const o = officeSim();
    o.lead('lead0', 0, true);
    const hire = o.hire('hire0', 'lead0', 0);
    hire.push({ t: 'thinking', sid: 'hire0', ts: 100 }, 100);
    o.run(0, 15_000);
    expect(atTile(hire.currentTile(), hire.home)).toBe(true);
    expect(atTile(hire.currentTile(), DOOR)).toBe(false);
  });

  it('a short thought after a task carries on where the task was done, not back at the desk', () => {
    const o = officeSim();
    const lead = o.lead('lead0', 0, true);
    const [start, end] = tool('lead0', 'bash', 100, 'npm run build');
    lead.push(start, 100);
    o.run(0, 12_000);
    const there = lead.currentTile();
    expect(SLOTS.racks!.some((s) => atTile(s, there))).toBe(true);
    lead.push({ ...end, ts: 12_000 }, 12_000);
    lead.push({ t: 'thinking', sid: 'lead0', ts: 12_000 }, 12_000);
    o.run(12_000, 14_000);
    expect(lead.act()).toBe('think');
    expect(atTile(lead.currentTile(), there)).toBe(true);
    expect(statusText(lead, false)).toBe('thinking');
  });

  it("a helper hands the report in at the lead's desk, not wherever the lead is walking", () => {
    const o = officeSim();
    const lead = o.lead('lead0', 0, true);
    lead.push(tool('lead0', 'browser', 50, 'open the site')[0], 50);
    const hire = o.hire('hire0', 'lead0', 0);
    const [start, end] = tool('hire0', 'read', 100, 'notes.md');
    hire.push(start, 100);
    hire.push({ ...end, ts: 1500 }, 1500);
    hire.push({ t: 'turn_end', sid: 'hire0', ts: 1600 }, 1600);
    let gathered = false;
    o.run(0, 35_000, (now) => {
      if (hire.act() === 'report' && hire.arrived() && inRoom('Lobby', hire.currentTile())) gathered = true;
    });
    expect(SLOTS.kiosk!.some((k) => atTile(k, lead.currentTile()))).toBe(true);
    expect(gathered).toBe(false);
  });

  it('a helper whose work is done goes home from the report, not back to the seat first', () => {
    const o = officeSim();
    o.lead('lead0', 0, true);
    const hire = o.hire('hire0', 'lead0', 0);
    o.run(0, 12_000);
    expect(atTile(hire.currentTile(), hire.home)).toBe(true);
    const [start, end] = tool('hire0', 'read', 12_000, 'notes.md');
    hire.push(start, 12_000);
    hire.push({ ...end, ts: 13_000 }, 13_000);
    hire.push({ t: 'turn_end', sid: 'hire0', ts: 13_100 }, 13_100);
    let reported = false;
    let backAtSeat = false;
    o.run(12_000, 60_000, () => {
      if (!o.chars.has('hire0')) return;
      if (hire.act() === 'report') reported = true;
      if (reported && !hire.act() && atTile(hire.currentTile(), hire.home)) backAtSeat = true;
    });
    expect(reported).toBe(true);
    expect(o.chars.has('hire0')).toBe(false);
    expect(backAtSeat).toBe(false);
  });
});
