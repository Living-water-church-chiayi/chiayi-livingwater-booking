import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingUpdateUrl } from '../src/utils/bookingVersion.ts';

const root = 'https://example.test/booking/';
const page = root + '?from=line&bookingVersion=old#calendar';
const loaded = root + 'assets/index-old.js';

test('the reload link bypasses stale HTML and preserves the path and LINE parameters', () => {
  const version = { entry: 'assets/index-a_B-23.js' };
  const url = bookingUpdateUrl(version, loaded, page);
  assert.equal(url, root + '?from=line&bookingVersion=a_B-23#calendar');
  assert.equal(bookingUpdateUrl(version, root + version.entry, url), null);
});

test('the current build and an invalid response never produce a reload link', () => {
  for (const version of [{ entry: 'assets/index-old.js' }, null, {}, { entry: '//other.test/app.js' }]) {
    assert.equal(bookingUpdateUrl(version, loaded, page), null);
  }
});
