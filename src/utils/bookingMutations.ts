import { httpsCallable } from 'firebase/functions';
import { auth, bookingFunctions } from '../firebase';
import { ensureBookingIdentity } from '../hooks/useBookingIdentity';
import { errorCode, replayableBookingChange, uncertainCodes, type BookingWrite, type MutationRequest } from './cloudWrite';
export type { BookingData, BookingWrite } from './cloudWrite';

const callMutation = httpsCallable<MutationRequest, { ok: boolean }>(
  bookingFunctions, 'mutateBookings', { timeout: 65_000 }
);

export async function commitBookingChange(
  intent: readonly unknown[],
  build: (uid: string) => Promise<BookingWrite[]>,
  staffName?: string,
): Promise<readonly BookingWrite[]> {
  if (!navigator.onLine) throw new Error('需要網路連線才能確認預約。');
  const { uid } = await ensureBookingIdentity();
  return replayableBookingChange(uid, intent, build, (request) => {
    if (auth.currentUser?.uid !== uid) throw new Error('借用身分已變更，請重新開啟預約。');
    return callMutation(request);
  }, staffName);
}

export function bookingMutationMessage(error: unknown): string {
  const code = errorCode(error);
  if (code === 'already-exists') {
    const details = (error as { details?: { date?: unknown; reason?: string } }).details;
    if (details?.reason !== 'slot-conflict') return '這筆預約的識別碼已被使用，請重新查看月曆。';
    const when = typeof details.date === 'string' ? details.date + ' ' : '';
    return when + '這個時段已被預約，請選擇其他時段。';
  }
  if (code === 'permission-denied') return '目前的借用身分沒有權限執行這項操作。';
  if (code === 'not-found') return '找不到這筆預約，請重新查看月曆。';
  if (code === 'unauthenticated' || code.startsWith('auth/')) return '無法確認借用身分，請確認網路後再試。';
  if (code === 'invalid-argument' || code === 'failed-precondition') {
    return error instanceof Error ? error.message : '預約資料有誤，請檢查後再送出。';
  }
  if (code === 'aborted' || code === 'resource-exhausted') return '目前同時操作的人較多，請稍後再送出。';
  if (uncertainCodes.has(code) && code !== '') return '尚未收到預約結果。恢復連線後可再次送出，系統會核對原來的請求。';
  return error instanceof Error ? error.message : '預約異動失敗，請稍後重試。';
}
