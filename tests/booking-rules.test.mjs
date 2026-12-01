import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeRepeatOccurrenceCount, getConflictingBookings, getRepeatLimitDate, isChurchWideBooking,
} from '../src/utils/bookingUtils.ts';

const reservation = {
  id: 'first', venue: '馬可餐廳', date: '2026-12-01', startTime: '09:00', endTime: '10:00',
  borrower: '小組', purpose: '聚會', uid: 'anonymous',
};

test('legacy bookings conflict only when the same venue and date actually overlap', () => {
  const conflicts = (changes) => getConflictingBookings([reservation], { ...reservation, ...changes }, null);
  assert.equal(conflicts({ startTime: '09:30' }).length, 1);
  assert.equal(conflicts({ startTime: '10:00', endTime: '11:00' }).length, 0);
  assert.equal(conflicts({ startTime: '08:00', endTime: '09:00' }).length, 0);
  assert.equal(conflicts({ date: '2026-12-02' }).length, 0);
  assert.equal(conflicts({ venue: '飛鷹堂' }).length, 0);
  assert.deepEqual(getConflictingBookings([reservation], reservation, reservation.id), []);
});

test('a church-wide lock blocks venue bookings in either direction, with the Tuesday prayer exception', () => {
  const service = { ...reservation, id: 'service', bookingType: 'special-service', venue: '全教會' };
  assert.deepEqual(getConflictingBookings([service], reservation, null), [service]);
  assert.deepEqual(getConflictingBookings([reservation], service, null), [reservation]);
  const prayer = { ...service, purpose: '愛家禱告會' };
  assert.deepEqual(getConflictingBookings([prayer], reservation, null), []);
  assert.equal(isChurchWideBooking({ ...prayer, date: '2026-12-02' }), true);
});

test('monthly odd and even week schedules use the week of the month and an inclusive end date', () => {
  assert.equal(computeRepeatOccurrenceCount('2026-12-01', 'odd-weeks', '2027-01-05', false), 4);
  assert.equal(computeRepeatOccurrenceCount('2026-12-08', 'even-weeks', '2027-01-12', false), 3);
  assert.equal(getRepeatLimitDate('2027-11-30'), '2028-02-29');
  assert.equal(computeRepeatOccurrenceCount('2026-12-01', 'daily', '', true), 91);
});
