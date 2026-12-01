import assert from 'node:assert/strict';
import test from 'node:test';
import { findNextAvailableSlot, getBlockingDayBookings } from '../src/utils/availability.ts';
import { timeToMinutes } from '../src/utils/bookingUtils.ts';

const venue = '馬可餐廳';
const date = '2026-12-01'; // Tuesday, for the existing home prayer meeting exception.
const slot = (startTime, endTime) => ({ startTime, endTime });
const booking = (id, startTime, endTime, extra = {}) => ({
  id, date, venue, startTime, endTime, purpose: '聚會', ...extra,
});

test('the exact gap between adjacent bookings is usable', () => {
  const busy = [slot('08:00', '09:00'), slot('10:00', '11:00')];
  assert.deepEqual(findNextAvailableSlot(busy, timeToMinutes('08:30'), 60), slot('09:00', '10:00'));
});

test('overlapping blocks and touching blocks preserve the requested duration', () => {
  const busy = [slot('09:00', '10:15'), slot('10:00', '11:00'), slot('11:00', '11:32')];
  assert.deepEqual(findNextAvailableSlot(busy, timeToMinutes('09:05'), 90), slot('11:35', '13:05'));
});

test('use the earliest allowed start and allow the exact closing boundary', () => {
  assert.deepEqual(findNextAvailableSlot([], timeToMinutes('04:15'), 60), slot('05:00', '06:00'));
  assert.deepEqual(findNextAvailableSlot([], timeToMinutes('20:59'), 60), slot('21:00', '22:00'));
  assert.equal(findNextAvailableSlot([], timeToMinutes('21:01'), 5), null);
  assert.equal(findNextAvailableSlot([], timeToMinutes('21:00'), 65), null);
  assert.equal(findNextAvailableSlot([], timeToMinutes('10:00'), 0), null);
});

test('a venue suggestion includes church-wide blocks and omits unrelated records', () => {
  const church = { venue: '全教會', bookingType: 'special-service' };
  const bookings = [
    booking('church', '11:00', '12:00', church),
    booking('other-room', '12:00', '20:00', {venue: '副堂'}),
    booking('earlier', '09:00', '10:30'),
    booking('editing', '12:00', '13:00'),
    booking('tomorrow', '12:00', '14:00', {date: '2026-12-02'}),
    booking('prayer', '12:00', '13:00', {...church, purpose: '愛家禱告會'}),
  ];
  const busy = getBlockingDayBookings(bookings, date, venue, false, 'editing');
  assert.deepEqual(busy.map(b => b.id), ['earlier', 'church']);
  assert.deepEqual(findNextAvailableSlot(busy, timeToMinutes('09:00'), 90), slot('12:00', '13:30'));
});

test('a church-wide reservation considers every room on the selected day', () => {
  const bookings = [booking('restaurant', '10:00', '11:00'), booking('hall', '11:00', '12:00', {venue: '副堂'})];
  const busy = getBlockingDayBookings(bookings, date, '全教會', true, null);
  assert.deepEqual(findNextAvailableSlot(busy, timeToMinutes('10:00'), 60), slot('12:00', '13:00'));
});
