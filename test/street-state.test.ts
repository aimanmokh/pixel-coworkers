import { describe, expect, it } from 'vitest';
import { busSignFor, StreetDay, streetEvent } from '../src/web/street-state';
import { posterFor } from '../src/web/street-signs';
import { tinyPixels, tinyWidth } from '../src/web/tiny-font';
import { Traffic } from '../src/web/traffic';
import type { AgentEvent } from '../src/core/types';

const tool = (kind: 'web' | 'mcp' | 'read' | 'other'): AgentEvent => ({ t: 'tool_start', sid: 's', ts: 0, id: 'i', tool: 'X', kind, label: '', lines: [] });

describe('the street reacts to the work', () => {
  it('sends a van for web fetches and a cargo bike for MCP calls', () => {
    const t = new Traffic();
    const day = new StreetDay();
    streetEvent(t, tool('web'), 0, day);
    streetEvent(t, tool('mcp'), 0, day);
    expect(t.vehicles.map((v) => v.kind).sort()).toEqual(['bike', 'van']);
  });

  it('sends the sweeper when a context is compacted, one at a time', () => {
    const t = new Traffic();
    streetEvent(t, { t: 'compact', sid: 's', ts: 0 }, 0);
    streetEvent(t, { t: 'compact', sid: 's', ts: 0 }, 0);
    expect(t.vehicles.filter((v) => v.kind === 'sweeper')).toHaveLength(1);
  });

  it('remembers today’s tools for the poster, once each, and forgets them tomorrow', () => {
    const day = new StreetDay();
    const d = new Date(2026, 11, 13, 10);
    day.noteTool('web', d);
    day.noteTool('web', d);
    day.noteTool('other', d);
    day.noteTool('mcp', d);
    expect(day.snapshot([], 0, d).tools).toEqual(['web', 'mcp']);
    expect(day.snapshot([], 0, new Date(2026, 11, 14, 9)).tools).toEqual([]);
  });

  it('counts helpers done today', () => {
    const day = new StreetDay();
    const d = new Date(2026, 11, 13, 10);
    day.helperDone(d);
    day.helperDone(d);
    expect(day.snapshot(['#fff'], 3, d)).toMatchObject({ helpersDone: 2, helpersAtWork: 3, bikes: ['#fff'] });
  });

  it('letters the bus with the lead’s project in their colour', () => {
    expect(busSignFor({ project: 'shop-api', palette: { shirt: '#e05d5d' } })).toEqual({ text: 'SHOP-API', colour: '#e05d5d' });
    expect(busSignFor(undefined)).toBeNull();
    expect(busSignFor({ project: 'a-very-long-project-name', palette: { shirt: '#000' } })!.text.length).toBeLessThanOrEqual(12);
  });

  it('turns the poster every 30 s through today’s tools', () => {
    expect(posterFor([], 0)).toBeNull();
    expect(posterFor(['web', 'mcp'], 0)).toBe('web');
    expect(posterFor(['web', 'mcp'], 31_000)).toBe('mcp');
  });

  it('has a tiny font that fits SHOP-API in the bus band', () => {
    expect(tinyWidth('SHOP-API')).toBe(31);
    expect(tinyPixels('-')).toEqual([[0, 2], [1, 2], [2, 2]]);
  });
});
