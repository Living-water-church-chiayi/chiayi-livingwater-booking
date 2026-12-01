import assert from 'node:assert/strict';
import test from 'node:test';
import { replayableBookingChange } from '../src/utils/cloudWrite.ts';

test('a lost response replays the same request and document IDs without rebuilding the series', async () => {
  const intent = ['save', { venue: '馬可餐廳', date: '2030-07-28' }];
  const original = [{ action: 'create', id: crypto.randomUUID(), data: { venue: '馬可餐廳' } }];
  const attempts = [];
  let builds = 0;
  const build = async () => { builds++; return original; };
  const loseResponse = async (request) => {
    attempts.push(request);
    throw Object.assign(new Error('response lost'), { code: 'functions/unavailable' });
  };
  await assert.rejects(replayableBookingChange('guest-a', intent, build, loseResponse));
  const result = await replayableBookingChange('guest-a', intent, build, async (request) => { attempts.push(request); });
  assert.equal(builds, 1);
  assert.deepEqual(attempts[0], attempts[1]);
  assert.deepEqual(result, original);
  await replayableBookingChange('guest-a', intent, build, async (request) => { attempts.push(request); });
  assert.equal(builds, 2);
  assert.notEqual(attempts[1].requestId, attempts[2].requestId);
});

test('two guests have separate pending requests and definitive rejections are discarded', async () => {
  const ids = [];
  const intent = ['delete', 'old-booking', false, '甲同工'];
  const build = async () => [{ action: 'delete', id: 'old-booking' }];
  const fail = (code) => async (request) => {
    assert.equal(request.staffName, '甲同工');
    ids.push(request.requestId);
    throw Object.assign(new Error(code), { code });
  };
  await assert.rejects(replayableBookingChange('guest-a', intent, build, fail('functions/deadline-exceeded'), '甲同工'));
  await assert.rejects(replayableBookingChange('guest-b', intent, build, fail('functions/permission-denied'), '甲同工'));
  await assert.rejects(replayableBookingChange('guest-b', intent, build, fail('functions/permission-denied'), '甲同工'));
  await replayableBookingChange('guest-a', intent, build, async (request) => ids.push(request.requestId), '甲同工');
  assert.equal(ids[0], ids[3]);
  assert.equal(new Set(ids).size, 3);
});
