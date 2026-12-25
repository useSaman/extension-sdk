// A tiny stand-in host, to check the client against the documented protocol. Run: node --test test/bridge.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BridgeError, connect, PROTOCOL } from '../bridge/bridge.js';

/** A page window with a parent that plays the host. `onRequest` answers requests. */
function setup({ protocol = PROTOCOL, onRequest = () => ({ result: {} }), openChannel = true } = {}) {
  const listeners = new Set();
  const parent = {
    postMessage(msg) {
      if (msg?.saman !== 'load' || !openChannel) return;
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = (e) => {
        const m = e.data;
        if (typeof m.id === 'number') port1.postMessage({ id: m.id, ...onRequest(m, port1) });
      };
      queueMicrotask(() => {
        for (const fn of listeners) fn({ source: parent, data: { saman: 'hello', protocol, capabilities: ['storage.get'] }, ports: [port2] });
      });
      parent.port = port1;
    },
  };
  const win = {
    parent,
    addEventListener: (_t, fn) => listeners.add(fn),
    removeEventListener: (_t, fn) => listeners.delete(fn),
  };
  return { win, parent, listeners };
}

test('connects and makes a request', async () => {
  const { win, parent } = setup({ onRequest: (m) => ({ result: { echoed: m.method, params: m.params } }) });
  const bridge = await connect({ win });
  assert.deepEqual(bridge.capabilities, ['storage.get']);
  const r = await bridge.storage.get('greeting', 'user');
  assert.deepEqual(r, { echoed: 'storage.get', params: { key: 'greeting', scope: 'user' } });
  parent.port.close();
});

test('maps an error answer to BridgeError with its code', async () => {
  const { win, parent } = setup({ onRequest: () => ({ error: { code: 'forbidden', message: 'no scope' } }) });
  const bridge = await connect({ win });
  await assert.rejects(bridge.api('GET', '/issues/X-1'), (e) => e instanceof BridgeError && e.code === 'forbidden');
  parent.port.close();
});

test('delivers host events', async () => {
  const { win, parent } = setup();
  const bridge = await connect({ win });
  const got = new Promise((resolve) => bridge.on('theme.changed', resolve));
  parent.port.postMessage({ event: 'theme.changed', data: { mode: 'dark', accent: '#000000' } });
  assert.deepEqual(await got, { mode: 'dark', accent: '#000000' });
  parent.port.close();
});

test('ignores a hello that does not come from the parent', async () => {
  const { win, listeners } = setup({ openChannel: false });
  const p = connect({ win, timeoutMs: 50 });
  const forged = { source: {}, data: { saman: 'hello', protocol: PROTOCOL }, ports: [new MessageChannel().port2] };
  for (const fn of listeners) fn(forged);
  await assert.rejects(p, (e) => e.code === 'timeout');
});

test('refuses a host with another protocol', async () => {
  const { win, parent } = setup({ protocol: 2 });
  await assert.rejects(connect({ win }), (e) => e.code === 'unsupported');
  parent.port?.close();
});

test('a request that gets no answer times out', async () => {
  const { win, parent } = setup({ onRequest: () => ({ result: undefined }) });
  const bridge = await connect({ win });
  parent.port.onmessage = () => {}; // host stops answering
  await assert.rejects(bridge.call('x', {}, { timeoutMs: 30 }), (e) => e.code === 'timeout');
  parent.port.close();
});
