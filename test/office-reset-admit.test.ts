import { afterEach, describe, expect, it } from 'vitest';
import { applyPlan } from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { defaultDoc } from '../src/core/layout-doc';
import type { AgentEvent } from '../src/core/types';
import { applyOfficeDoc, type LiveOffice } from '../src/web/office-reset';
import { officeSim } from './helpers/office-sim';

describe('a layout change lets people waiting outside try again', () => {
  afterEach(() => applyPlan(MAIN));

  it('offers every waiting session to the new office, leads before helpers', () => {
    const o = officeSim();
    const lead: AgentEvent = { t: 'session', sid: 'l1', ts: 0, project: 'p', lastActive: 0 };
    const helper: AgentEvent = { t: 'subagent_start', sid: 'h1', ts: 0, parent: 'l1', label: 'x', role: 'general-purpose' };
    const seen: string[] = [];
    const office: LiveOffice = {
      chars: o.chars,
      overflow: new Map<string, AgentEvent>([['h1', helper], ['l1', lead]]),
      sim: o.sim,
      dog: { reset: () => undefined } as unknown as LiveOffice['dog'],
      admit: (ev) => seen.push(ev.sid),
    };
    applyOfficeDoc(defaultDoc(), office, 0);
    expect(seen).toEqual(['l1', 'h1']);
  });
});
