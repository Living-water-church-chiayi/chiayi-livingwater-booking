import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import config from '../firebase.json' with { type: 'json' };

// The public client, the callable and its rules all run locally under a demo project.
const project = 'demo-booking-functions';
const loopback = (service) => 'http://127.0.0.1:' + config.emulators[service].port;
const authUrl = loopback('auth') + '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-booking-key';
const callUrl = loopback('functions') + '/' + project + '/asia-northeast1/mutateBookings';
const docs = loopback('firestore') + '/v1/projects/' + project + '/databases/' + config.firestore[0].database + '/documents/';

async function post(url, body, token) {
  return fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(75_000),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: JSON.stringify(body),
  });
}

async function newBorrower() {
  const response = await post(authUrl, { returnSecureToken: true });
  assert.equal(response.status, 200);
  const { idToken, localId } = await response.json();
  assert.ok(idToken && localId);
  return { idToken, localId };
}

test('Dec 31 10:00–13:00 works through the callable where the legacy direct write was rejected', async () => {
  const data = {
    bookingType: 'standard', venue: '馬可餐廳', date: '2099-12-31', startTime: '10:00', endTime: '13:00',
    borrower: '測試小組', purpose: '聚會', repeat: 'none', repeatUntil: '2099-12-31', repeatForever: false, groupId: null,
  };
  const id = randomUUID();
  const collection = docs + 'bookings';
  const fields = Object.fromEntries(Object.entries({ ...data, uid: 'anonymous' }).map(([key, value]) =>
    [key, value === null ? { nullValue: null } : typeof value === 'boolean' ? { booleanValue: value } : { stringValue: value }]));
  const direct = await post(collection + '?documentId=' + id, { fields });
  assert.equal(direct.status, 403);
  assert.equal((await direct.json()).error.status, 'PERMISSION_DENIED');

  const { idToken } = await newBorrower();
  const request = { data: { requestId: randomUUID(), writes: [{ action: 'create', id, data }] } };
  assert.equal((await post(callUrl, request, idToken)).status, 200);
  const saved = (await (await fetch(collection + '/' + id)).json()).fields;
  for (const key of ['date', 'venue', 'startTime', 'endTime']) assert.equal(saved[key].stringValue, data[key]);
  const remove = { data: { requestId: randomUUID(), writes: [{ action: 'delete', id }] } };
  assert.equal((await post(callUrl, remove, idToken)).status, 200);
});

test('two anonymous sessions use the callable, while direct database changes are denied', async () => {
  const [a, b] = await Promise.all([newBorrower(), newBorrower()]);
  assert.notEqual(a.localId, b.localId);
  const call = (session, writes, staffName) => post(callUrl, { data: { requestId: randomUUID(), writes, staffName } }, session?.idToken);
  const data = { venue: '副堂', date: '2099-11-12', startTime: '10:00', endTime: '11:00', borrower: '同名的小組', purpose: '聚會' };
  const sessions = [a, b];
  const ids = sessions.map(() => randomUUID());
  assert.equal((await call(null, [{ action: 'delete', id: ids[0] }])).status, 401);
  const attempts = await Promise.all(sessions.map((session, i) => call(session, [{ action: 'create', id: ids[i], data }])));
  assert.deepEqual(attempts.map(r => r.status).sort(), [200, 409]);
  const winner = attempts.findIndex(r => r.ok);
  const owner = sessions[winner];
  const other = sessions[1 - winner];
  const id = ids[winner];
  const bookingUrl = docs + 'bookings/' + id;
  const saved = await fetch(bookingUrl);
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).fields.ownerUid.stringValue, owner.localId);
  assert.equal((await fetch(docs + 'bookings/' + ids[1 - winner])).status, 404);
  assert.equal((await fetch(docs + 'bookingDays/' + data.date)).status, 403);

  const remove = [{ action: 'delete', id }];
  const update = [{ action: 'update', id, data: { ...data, purpose: '修改後用途' } }];
  assert.equal((await call(null, remove)).status, 401);
  assert.equal((await call(other, update, '陳信一')).status, 403);
  assert.equal((await call(owner, update)).status, 200);
  assert.equal((await call(other, remove, '同名的小組')).status, 403);
  // New and previously installed clients must both use the guarded callable.
  for (const token of [undefined, owner.idToken, other.idToken]) {
    const response = await fetch(bookingUrl, { method: 'DELETE', headers: token ? { Authorization: 'Bearer ' + token } : {} });
    assert.equal(response.status, 403);
  }
  assert.equal((await call(other, remove, '陳信一')).status, 200);
  assert.equal((await fetch(bookingUrl)).status, 404);
});
