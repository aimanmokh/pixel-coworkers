import { describe, expect, it, vi } from 'vitest';
import { defaultDoc } from '../src/core/layout-doc';
import { layoutsClient } from '../src/web/layouts-client';

const target = () => ({ base: 'http://127.0.0.1:4317', token: 'tok' });
const reply = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });

describe('the /api/layouts client', () => {
  it('lists saved layouts and drops malformed entries', async () => {
    const fetchFn = vi.fn(async () => reply(200, [{ key: 'shop-abc', name: 'Shop', updated: 5 }, { key: '../x', name: 'bad', updated: 1 }, 'junk']));
    const list = await layoutsClient(target, fetchFn).list();
    expect(list).toEqual([{ key: 'shop-abc', name: 'Shop', updated: 5 }]);
    expect(fetchFn).toHaveBeenCalledWith('http://127.0.0.1:4317/api/layouts', expect.objectContaining({ headers: expect.objectContaining({ 'x-bullpen-token': 'tok' }) }));
  });

  it('gets a layout, or null when there is none (204) or it is not a valid document', async () => {
    expect(await layoutsClient(target, async () => reply(200, defaultDoc())).get('default')).toEqual(defaultDoc());
    expect(await layoutsClient(target, async () => reply(204)).get('default')).toBeNull();
    expect(await layoutsClient(target, async () => reply(200, { version: 3 })).get('default')).toBeNull();
  });

  it('puts a layout as JSON under its key and deletes one', async () => {
    const fetchFn = vi.fn(async () => reply(204));
    const client = layoutsClient(target, fetchFn);
    await client.put('shop-abc', defaultDoc());
    await client.remove('shop-abc');
    expect(fetchFn.mock.calls[0]).toEqual(['http://127.0.0.1:4317/api/layouts/shop-abc', expect.objectContaining({ method: 'PUT', body: JSON.stringify(defaultDoc()) })]);
    expect(fetchFn.mock.calls[1]).toEqual(['http://127.0.0.1:4317/api/layouts/shop-abc', expect.objectContaining({ method: 'DELETE' })]);
  });

  it.each([
    [422, /not a working office/],
    [409, /200 saved layouts/],
    [413, /too big/],
    [403, /refused/],
    [500, /\(500\)/],
  ])('turns HTTP %i into a message a person can read', async (status, message) => {
    await expect(layoutsClient(target, async () => reply(status)).put('shop-abc', defaultDoc())).rejects.toThrow(message);
  });

  it('refuses bad keys before asking, and explains when there is no connection', async () => {
    const fetchFn = vi.fn();
    await expect(layoutsClient(target, fetchFn).get('../etc')).rejects.toThrow(/key/);
    await expect(layoutsClient(() => null, fetchFn).list()).rejects.toThrow(/Not connected/);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('reports a network failure as a message', async () => {
    await expect(layoutsClient(target, async () => Promise.reject(new TypeError('fetch failed'))).list()).rejects.toThrow(/reach Pixel Coworkers/);
  });

  it('tells an old tab to reload after Pixel Coworkers restarted with a new token or port (QA-33 h)', async () => {
    await expect(layoutsClient(target, async () => reply(403)).put('shop-abc', defaultDoc())).rejects.toThrow(/reload this page/);
    await expect(layoutsClient(target, async () => Promise.reject(new TypeError('fetch failed'))).list()).rejects.toThrow(/reload this page/);
  });
});
