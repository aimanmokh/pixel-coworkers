import { describe, expect, it } from 'vitest';
import { drawerHeading } from '../src/web/drawer-heading';

const lead = { firstName: () => 'Haris', role: '', project: 'landing-page', title: 'landing-page' };
const helper = { firstName: () => 'Mina', role: 'researcher', project: 'landing-page', title: null };

describe('the drawer heading', () => {
  it('titles the drawer with the person, not the project twice', () => {
    const h = drawerHeading(lead, false);
    expect(h.title).toBe('Haris');
    expect(h.sub).toBe('landing-page');
  });

  it('shows role and project for a helper', () => {
    expect(drawerHeading(helper, false)).toEqual({ title: 'Mina', sub: 'researcher · landing-page' });
  });

  it('never leaks the project name in stream-safe mode', () => {
    expect(drawerHeading(helper, true)).toEqual({ title: 'Mina', sub: 'researcher' });
    expect(drawerHeading(lead, true).sub).not.toContain('landing');
    expect(drawerHeading(lead, true).title).toBe('Haris');
  });
});
