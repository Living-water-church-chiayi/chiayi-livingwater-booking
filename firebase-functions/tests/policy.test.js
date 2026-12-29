import assert from 'node:assert/strict';
import test from 'node:test';
import { checkFutureStart, overlaps, parseMutation, validDate } from '../booking-policy.js';

const slot = { date: '2030-01-01', venue: '馬可餐廳', startTime: '09:00', endTime: '10:00', purpose: '聚會', borrower: '小組' };
const make = data => parseMutation({ requestId: 'test', writes: [{ id: 'abc', action: 'create', data }] });

test('the booking boundary verifies actual dates, allowed times and venue type', () => {
  assert.ok(validDate('2028-02-29'));
  for (const data of [{date:'2029-02-29'}, {date:'2028-04-31'}, {startTime:'09:60'}, {endTime:'09:00'},
    {startTime:'04:59'}, {endTime:'22:01'}, {venue:'全教會'}, {bookingType:'sunday-service'},
    {ownerUid:'someone'}, {borrower:'   '}]) {
    assert.throws(() => make({...slot,...data}), {code:'invalid-argument'});
  }
  assert.equal(make({...slot,borrower:'  小組 '}).writes[0].data.borrower,'小組');
});
test('legacy standard slots are half-open and Tuesday prayer preserves other rooms', () => {
  assert.ok(overlaps(slot, slot));
  assert.equal(overlaps(slot,{...slot,startTime:'10:00',endTime:'11:00'}),false);
  const prayer = {...slot, venue:'全教會',bookingType:'special-service',purpose:'愛家禱告會'};
  assert.equal(overlaps(slot,prayer),false);
  assert.ok(overlaps(prayer,prayer));
  assert.ok(overlaps({...slot,date:'2030-01-02'},{...prayer,date:'2030-01-02'}));
  assert.ok(overlaps(slot,{...prayer,purpose:'主日崇拜'}));
});
test('the time check follows Taipei and preserves edits to unchanged starts', () => {
  const now = new Date('2030-01-01T01:01:00Z');
  assert.throws(() => checkFutureStart(slot,undefined,now),{code:'failed-precondition'});
  checkFutureStart(slot,slot,now);
  checkFutureStart({...slot,startTime:'09:01'},undefined,now);
});
