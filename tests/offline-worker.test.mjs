import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const scope = 'https://example.test/booking/';
const build = {
  id: 'test-release',
  html: '<script type="module" src="./assets/app.js"></script>',
  files: ['assets/app.js', 'assets/app.css', 'assets/kitchen.webp'],
};
const source = (await readFile(new URL('../public/sw.js', import.meta.url), 'utf8'))
  .replace('/* precache manifest */ null', () => JSON.stringify(build));

function worker({ failInstall = false, fetch = async () => { throw new Error('offline'); } } = {}) {
  const listeners = new Map();
  const cacheNames = new Set(['chiayi-livingwater-pwa-v1', 'chiayi-livingwater-booking:older', 'other-app']);
  const files = new Set();
  let installReady = false;
  const cache = {
    addAll: async (requests) => {
      if (failInstall) throw new Error('missing asset');
      for (const request of requests) files.add(request.url);
    },
    match: async (request) => files.has(request.url.split('?')[0]) ? new Response('cached file') : undefined,
  };
  vm.runInNewContext(source, {
    URL, Request, Response,
    self: {
      registration: { scope },
      addEventListener: (type, handle) => listeners.set(type, handle),
      skipWaiting: async () => { installReady = true; },
      clients: { claim: async () => {} },
    },
    caches: {
      open: async (name) => { cacheNames.add(name); return cache; },
      keys: async () => [...cacheNames],
      delete: async (name) => cacheNames.delete(name),
    },
    fetch,
  });
  function dispatch(type, request) {
    let result;
    const capture = (promise) => { result = promise; };
    listeners.get(type)({ request, waitUntil: capture, respondWith: capture });
    return result;
  }
  return { dispatch, cacheNames, files, isReady: () => installReady };
}

test('a cached direct-write page is replaced by the installed app, while newer booking clients still load', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const request = { method: 'GET', mode: 'navigate', url: scope + '?launch=1' };
  const modes = [];
  let networkPage = '<script type="module" src="./assets/legacy.js"></script>';
  const sw = worker({ fetch: async (_, options) => {
    modes.push(options.cache);
    return new Response(networkPage);
  } });
  assert.equal(await (await sw.dispatch('fetch', request)).text(), build.html);
  networkPage = html;
  assert.equal(await (await sw.dispatch('fetch', request)).text(), html);
  assert.deepEqual(modes, ['no-cache', 'no-cache']);
});

test('a first install includes this release’s application, styles and photos for offline reload', async () => {
  const sw = worker();
  await sw.dispatch('install');
  assert.equal(sw.isReady(), true);
  for (const asset of build.files) {
    const url = new URL(asset, scope).href;
    assert.ok(sw.files.has(url));
    const response = await sw.dispatch('fetch', { method: 'GET', mode: 'cors', url });
    assert.equal(await response.text(), 'cached file');
  }
  const page = await sw.dispatch('fetch', { method: 'GET', mode: 'navigate', url: scope });
  assert.equal(await page.text(), build.html);
  assert.match(page.headers.get('Content-Type'), /text\/html/);
});

test('incomplete installs leave the previous worker in charge', async () => {
  const sw = worker({ failInstall: true });
  await assert.rejects(sw.dispatch('install'), /missing asset/);
  assert.equal(sw.isReady(), false);
});

test('activation only removes caches for this booking application', async () => {
  const sw = worker();
  await sw.dispatch('install');
  await sw.dispatch('activate');
  assert.deepEqual([...sw.cacheNames].sort(), ['chiayi-livingwater-booking:test-release', 'other-app']);
  for (const url of ['https://example.test/another-app/icon.png', scope + 'assets/newer-release.js']) {
    assert.equal(sw.dispatch('fetch', { method: 'GET', url }), undefined);
  }
});
