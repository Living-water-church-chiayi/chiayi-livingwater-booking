import { HttpsError } from 'firebase-functions/v2/https';

const venues = new Set(['2F主堂', '飛鷹堂', '副堂', '馬可餐廳', '4F', '3F大空間', '3F幼幼班', '3F會議室', '方舟小棧', '豐盛教室', '地下室']);
const repeats = new Set(['none', 'daily', 'weekly', 'biweekly', 'odd-weeks', 'even-weeks']);
const formFields = new Set(['bookingType', 'venue', 'date', 'startTime', 'endTime', 'borrower', 'purpose', 'groupId', 'repeat', 'repeatUntil', 'repeatForever']);
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const taipeiClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function invalid(message) { throw new HttpsError('invalid-argument', message); }
function record(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function validId(id) { return typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id) && !/^__.*__$/.test(id); }

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function text(value, max, field) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) invalid(field + '長度不正確。');
  return value.trim();
}

function bookingData(data) {
  if (!record(data) || Object.keys(data).some(key => !formFields.has(key))) invalid('預約欄位不正確。');
  const { bookingType = 'standard', venue, date, startTime, endTime, groupId = null,
    repeat = 'none', repeatUntil = date, repeatForever = false } = data;
  if (!['standard', 'sunday-service', 'special-service'].includes(bookingType)) invalid('預約類型不正確。');
  if (bookingType === 'standard' ? !venues.has(venue) : venue !== '全教會') invalid('場地不正確。');
  if (!validDate(date) || !validDate(repeatUntil)) invalid('預約日期不正確。');
  if (typeof startTime !== 'string' || typeof endTime !== 'string' ||
      !timePattern.test(startTime) || !timePattern.test(endTime) ||
      startTime < '05:00' || startTime > '21:00' || endTime > '22:00' || endTime <= startTime) invalid('借用時段不正確。');
  if (!repeats.has(repeat) || typeof repeatForever !== 'boolean' || (groupId !== null && !validId(groupId))) invalid('重複預約格式不正確。');
  return { bookingType, venue, date, startTime, endTime, borrower: text(data.borrower, 99, '借用人'),
    purpose: text(data.purpose, 499, '用途'), groupId, repeat, repeatUntil, repeatForever };
}

export function parseMutation(payload) {
  if (!record(payload) || !validId(payload.requestId) || !Array.isArray(payload.writes) ||
      payload.writes.length < 1 || payload.writes.length > 200) invalid('預約異動格式或筆數不正確。');
  const ids = new Set();
  const writes = payload.writes.map(write => {
    if (!record(write) || !validId(write.id) || ids.has(write.id)) invalid('預約識別碼不正確或重複。');
    ids.add(write.id);
    if (write.action === 'delete') return { action: 'delete', id: write.id };
    if (write.action !== 'create' && write.action !== 'update') invalid('預約操作不正確。');
    return { action: write.action, id: write.id, data: bookingData(write.data) };
  });
  return { requestId: payload.requestId, writes };
}

export function checkFutureStart(data, previous, now) {
  if (previous?.date === data.date && previous?.startTime === data.startTime) return;
  if (data.date + ' ' + data.startTime < taipeiClock.format(now)) {
    throw new HttpsError('failed-precondition', '這個開始時間已過，請選擇其他時段。');
  }
}

function churchWide(booking) {
  if (booking.bookingType !== 'sunday-service' && booking.bookingType !== 'special-service') return false;
  return !(typeof booking.purpose === 'string' && booking.purpose.includes('愛家禱告會') &&
    new Date(booking.date + 'T00:00:00Z').getUTCDay() === 2);
}

export function overlaps(a, b) {
  return a.date === b.date && a.startTime < b.endTime && b.startTime < a.endTime &&
    (a.venue === b.venue || churchWide(a) || churchWide(b));
}
