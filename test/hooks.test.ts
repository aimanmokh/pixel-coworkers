import { describe, expect, it } from 'vitest';
import { HOOK_PATH, hookEventFromBody, parseSettings, staleBackups, withHook, withoutHook } from '../src/server/hooks';

const url = `http://127.0.0.1:4317${HOOK_PATH}`;

describe('withHook / withoutHook', () => {
  it('adds a Notification http hook without touching other settings', () => {
    const before = { model: 'opus', hooks: { Stop: [{ hooks: [{ type: 'command', command: 'say done' }] }] } };
    const after = withHook(before, url, 'sekret');
    expect(after.model).toBe('opus');
    expect(after.hooks.Stop).toEqual(before.hooks.Stop);
    const group = after.hooks.Notification?.[0];
    expect(group?.matcher).toContain('permission_prompt');
    expect(group?.hooks[0]).toMatchObject({ type: 'http', url, headers: { 'X-Bullpen-Secret': 'sekret' } });
    expect(before.hooks).not.toHaveProperty('Notification');
  });

  it('is idempotent', () => {
    const once = withHook({}, url, 's');
    expect(withHook(once, url, 's')).toEqual(once);
  });

  it('never registers on events that can approve, block or add context', () => {
    const after = withHook({}, url, 's');
    expect(Object.keys(after.hooks).sort()).toEqual(['Notification', 'SessionEnd']);
  });

  it('adds a SessionEnd hook so agents leave as soon as their session closes', () => {
    const group = withHook({}, url, 's').hooks.SessionEnd?.[0];
    expect(group?.hooks[0]).toMatchObject({ type: 'http', url, headers: { 'X-Bullpen-Secret': 's' } });
  });

  it('removes only its own entries and drops empty events', () => {
    const mine = withHook({ hooks: { Notification: [{ hooks: [{ type: 'command', command: 'beep' }] }] } }, url, 's');
    const cleaned = withoutHook(mine);
    expect(cleaned.hooks?.Notification).toEqual([{ hooks: [{ type: 'command', command: 'beep' }] }]);
    expect(withoutHook(withHook({}, url, 's'))).toEqual({});
  });
});

describe('hookEventFromBody', () => {
  it('turns SessionEnd into a session_end event', () => {
    expect(hookEventFromBody({ session_id: 's1', hook_event_name: 'SessionEnd', reason: 'prompt_input_exit' }, 5)).toEqual({ t: 'session_end', sid: 's1', ts: 5 });
    expect(hookEventFromBody({ hook_event_name: 'SessionEnd' }, 5)).toBeNull();
  });

  it('turns a permission prompt into a waiting event for the session', () => {
    const ev = hookEventFromBody({ session_id: 's1', hook_event_name: 'Notification', notification_type: 'permission_prompt' }, 10);
    expect(ev).toEqual({ t: 'waiting', sid: 's1', ts: 10, reason: 'permission' });
  });

  it('targets the subagent when agent_id is present, without the agent- prefix', () => {
    const ev = hookEventFromBody({ session_id: 's1', agent_id: 'agent-ab12', notification_type: 'agent_needs_input' }, 10);
    expect(ev).toMatchObject({ sid: 'ab12', reason: 'input' });
  });

  it('ignores other notifications and malformed bodies', () => {
    expect(hookEventFromBody({ session_id: 's1', notification_type: 'auth_success' }, 1)).toBeNull();
    expect(hookEventFromBody('nope', 1)).toBeNull();
    expect(hookEventFromBody({ notification_type: 'permission_prompt' }, 1)).toBeNull();
  });
});

describe('settings file handling', () => {
  it('explains a broken settings file instead of throwing a raw parse error', () => {
    expect(() => parseSettings('{ "hooks": ', '/x/settings.json')).toThrow(/not valid JSON.*fix it by hand/);
    expect(() => parseSettings('[1,2]', '/x/settings.json')).toThrow(/not a JSON object/);
    expect(parseSettings('{"a":1}', '/x/settings.json')).toEqual({ a: 1 });
  });

  it('keeps only the newest three backups', () => {
    const names = ['settings.json', 'settings.json.bullpen-backup-100', 'settings.json.bullpen-backup-400', 'settings.json.bullpen-backup-200', 'settings.json.bullpen-backup-300', 'other.json'];
    expect(staleBackups(names, 'settings.json')).toEqual(['settings.json.bullpen-backup-100']);
  });

  it('never deletes files whose suffix is not a timestamp', () => {
    const names = ['settings.json.bullpen-backup-1', 'settings.json.bullpen-backup-2', 'settings.json.bullpen-backup-3', 'settings.json.bullpen-backup-4', 'settings.json.bullpen-backup-mine'];
    expect(staleBackups(names, 'settings.json')).toEqual(['settings.json.bullpen-backup-1']);
  });
});
