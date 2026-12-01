import assert from 'node:assert/strict';
import test from 'node:test';
import { withWriteTimeout } from '../src/utils/cloudWrite.ts';

test('a timed-out write cannot be resubmitted before the SDK reports its outcome', async () => {
  for (const succeeds of [true, false]) {
    let settle;
    let lateSuccesses = 0;
    const original = new Promise((resolve, reject) => {
      settle = () => succeeds ? resolve() : reject(new Error('rejected by server'));
    });
    await assert.rejects(
      withWriteTimeout(() => original, { timeoutMs: 5, onLateSuccess: () => { lateSuccesses++; } }),
      /WRITE_TIMEOUT/,
    );
    let retries = 0;
    const retry = async () => ++retries;
    await assert.rejects(withWriteTimeout(retry), /WRITE_UNCONFIRMED/);
    assert.equal(retries, 0);
    settle();
    await original.catch(() => {});
    assert.equal(lateSuccesses, succeeds ? 1 : 0);
    assert.equal(await withWriteTimeout(retry), 1);
  }
});
