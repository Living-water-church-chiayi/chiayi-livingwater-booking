import { createHash } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import staffNames from './staff-names.json' with { type: 'json' };
import { checkFutureStart, overlaps, parseMutation, validDate } from './booking-policy.js';

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const runningByDatabase = new WeakMap();
const retryableCodes = new Set([1, 2, 4, 6, 8, 9, 10, 13, 14]);

function hasMatchingReceipt(snapshot, fingerprint) {
  if (!snapshot.exists) return false;
  if (snapshot.get('fingerprint') !== fingerprint) throw new HttpsError('already-exists', '此請求編號已用於另一筆操作。');
  return true;
}

// Collapse simultaneous retries within this function instance. The transaction's
// private receipt independently enforces idempotence across different instances.
function commitOnce(db, receipt, fingerprint, commit) {
  if (!runningByDatabase.has(db)) runningByDatabase.set(db, new Map());
  const running = runningByDatabase.get(db);
  const key = receipt.id + ':' + fingerprint;
  if (running.has(key)) return running.get(key);
  const result = commit().catch(async error => {
    // A lost commit acknowledgement or an exhausted transaction retry may have
    // raced a successful commit on another instance. Only a matching receipt proves it.
    let snapshot;
    try {
      snapshot = await receipt.get();
    } catch {
      throw new HttpsError('unavailable', '目前無法確認送出結果，請稍後以原請求重試。');
    }
    if (hasMatchingReceipt(snapshot, fingerprint)) return { ok: true };
    if (retryableCodes.has(error.code)) throw new HttpsError('unavailable', '目前無法確認送出結果，請稍後以原請求重試。');
    throw error;
  }).finally(() => running.delete(key));
  running.set(key, result);
  return result;
}

async function readBookingsForDates(transaction, bookings, dates) {
  const queries = [];
  // "in" supports at most 30 dates. This needs only the built-in date index.
  for (let start = 0; start < dates.length; start += 30) {
    queries.push(transaction.get(bookings.where('date', 'in', dates.slice(start, start + 30))));
  }
  const snapshots = await Promise.all(queries);
  return snapshots.flatMap(snapshot => snapshot.docs);
}

/** Called only with the identity verified by Firebase's callable middleware. */
export async function runBookingMutation(db, identity, payload) {
  const uid = identity?.uid;
  if (typeof uid !== 'string' || !uid) throw new HttpsError('unauthenticated', '請重新連線後再送出預約。');
  const { requestId, writes } = parseMutation(payload);
  const staffName = typeof payload.staffName === 'string' ? payload.staffName.trim() : '';
  const singleStaffDelete = writes.length === 1 && writes[0].action === 'delete' && staffNames.includes(staffName);
  const fingerprint = hash([writes, singleStaffDelete ? staffName : null]);
  const receipt = db.collection('bookingMutationReceipts').doc(hash([uid, requestId]));
  const bookings = db.collection('bookings');
  const bookingRefs = writes.map(write => bookings.doc(write.id));

  return commitOnce(db, receipt, fingerprint, () => db.runTransaction(async transaction => {
    const priorReceipt = await transaction.get(receipt);
    if (hasMatchingReceipt(priorReceipt, fingerprint)) return { ok: true };
    const originals = await transaction.getAll(...bookingRefs);
    const lockedDates = new Set();
    const targetDates = new Set();
    const now = new Date();
    for (const [i, write] of writes.entries()) {
      const original = originals[i];
      if (write.action === 'create' && original.exists) throw new HttpsError('already-exists', '預約編號已經存在。');
      if (write.action !== 'create' && !original.exists) throw new HttpsError('not-found', '這筆預約已不存在。');
      if (original.exists && validDate(original.get('date'))) lockedDates.add(original.get('date'));
      if (write.data) {
        lockedDates.add(write.data.date);
        targetDates.add(write.data.date);
      }
    }
    if (writes.length + lockedDates.size + 1 > 500) throw new HttpsError('invalid-argument', '此次異動超過可一次處理的預約數。');

    // Reading and updating the same daily document serializes competing writes even
    // when both initially query a completely empty date. Moves lock both old and new dates.
    const dayRefs = [...lockedDates].sort().map(date => db.collection('bookingDays').doc(date));
    const daySnapshots = dayRefs.length ? await transaction.getAll(...dayRefs) : [];
    const owners = new Map(daySnapshots.map(day => [day.id, new Map(Object.entries(day.get('owners') ?? {}))]));
    let actingForAnother = false;
    for (const [i, write] of writes.entries()) {
      const original = originals[i].data();
      if (original) {
        // The private ledger distinguishes verified ownership from fields on legacy public documents.
        const originalOwners = owners.get(original.date);
        const own = originalOwners?.get(write.id) === uid && original.ownerUid === uid;
        if (!own && !singleStaffDelete) throw new HttpsError('permission-denied', '只有借用本人可修改這筆預約，代刪須由指定全職同工確認。');
        if (!own) actingForAnother = true;
        originalOwners?.delete(write.id);
      }
      if (write.data) {
        checkFutureStart(write.data, original, now);
        owners.get(write.data.date).set(write.id, uid);
      }
    }

    const existing = await readBookingsForDates(transaction, bookings, [...targetDates]);
    const byDate = new Map([...targetDates].map(date => [date, []]));
    const replacedIds = new Set(writes.map(write => write.id));
    for (const snapshot of existing) {
      if (!replacedIds.has(snapshot.id)) byDate.get(snapshot.get('date')).push(snapshot.data());
    }
    for (const { data } of writes) {
      if (!data) continue;
      const day = byDate.get(data.date);
      if (day.some(booking => overlaps(booking, data))) {
        const { date, startTime, endTime, venue } = data;
        throw new HttpsError('already-exists', '這個時段剛已被借用，請選擇其他時間。', { reason: 'slot-conflict', date, startTime, endTime, venue });
      }
      day.push(data);
    }

    for (const [i, write] of writes.entries()) {
      const ref = bookingRefs[i];
      if (write.action === 'delete') transaction.delete(ref);
      else if (write.action === 'create') {
        transaction.create(ref, { ...write.data, uid, ownerUid: uid, createdAt: FieldValue.serverTimestamp() });
      } else {
        transaction.update(ref, write.data);
      }
    }
    for (const ref of dayRefs) {
      transaction.set(ref, { owners: Object.fromEntries(owners.get(ref.id)), updatedAt: FieldValue.serverTimestamp() });
    }
    const receiptData = { fingerprint, committedAt: FieldValue.serverTimestamp() };
    if (actingForAnother) Object.assign(receiptData, { staffName, bookingId: writes[0].id, uid });
    transaction.create(receipt, receiptData);
    return { ok: true };
  }));
}
