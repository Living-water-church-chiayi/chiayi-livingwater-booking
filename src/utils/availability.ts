import { LATEST_START_TIME, MAX_BOOKING_TIME, MIN_BOOKING_TIME } from '../constants';
import type { Booking } from '../types';
import { compareBookingsForDisplay, isChurchWideBooking, minutesToTime, timeToMinutes } from './bookingUtils';

type TimeSlot = Pick<Booking, 'startTime' | 'endTime'>;

export function getBlockingDayBookings(
  bookings: readonly Booking[],
  date: string,
  venue: string,
  isChurchWide: boolean,
  editingId: string | null
): Booking[] {
  return bookings
    .filter((booking) =>
      booking.id !== editingId &&
      booking.date === date &&
      (isChurchWide || booking.venue === venue || isChurchWideBooking(booking))
    )
    .sort(compareBookingsForDisplay);
}

/** Search forward through the day's blocking bookings in chronological order. */
export function findNextAvailableSlot(
  sortedBookings: readonly TimeSlot[],
  earliestStart: number,
  duration: number
): TimeSlot | null {
  if (duration <= 0) return null;
  let start = Math.max(timeToMinutes(MIN_BOOKING_TIME), Math.ceil(earliestStart / 5) * 5);
  for (const booking of sortedBookings) {
    if (timeToMinutes(booking.startTime) >= start + duration) break;
    const end = timeToMinutes(booking.endTime);
    if (end > start) start = Math.ceil(end / 5) * 5;
  }
  if (start > timeToMinutes(LATEST_START_TIME) || start + duration > timeToMinutes(MAX_BOOKING_TIME)) return null;
  return { startTime: minutesToTime(start), endTime: minutesToTime(start + duration) };
}
