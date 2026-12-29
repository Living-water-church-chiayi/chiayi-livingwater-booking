import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import config from '../firebase.json' with { type: 'json' };

test('Cloudflare Pages serves the static calendar without discovering Firebase as Pages Functions', () => {
  const root = new URL('../', import.meta.url);
  assert.ok(existsSync(new URL(config.functions.source + '/index.js', root)));
  assert.equal(existsSync(new URL('functions/', root)), false,
    'Cloudflare builds the root functions/ directory as Pages Functions. Keep Firebase code outside it.');
});
