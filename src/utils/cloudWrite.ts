import type { BookingFormData } from '../types';

export type BookingData = BookingFormData & { groupId: string | null };
export type BookingWrite =
  | { action: 'create' | 'update'; id: string; data: BookingData }
  | { action: 'delete'; id: string };

export interface MutationRequest {
  requestId: string;
  writes: BookingWrite[];
  staffName?: string;
}

const pending = new Map<string, MutationRequest>();

function readPending(key: string): MutationRequest | undefined {
  if (pending.has(key)) return pending.get(key);
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (typeof saved?.requestId === 'string' && Array.isArray(saved.writes)) return saved;
  } catch { /* Storage is optional in private browsing. */ }
}

function remember(key: string, request: MutationRequest | null) {
  if (request) pending.set(key, request);
  else pending.delete(key);
  try {
    if (request) sessionStorage.setItem(key, JSON.stringify(request));
    else sessionStorage.removeItem(key);
  } catch { /* Keep the in-memory copy available for this page. */ }
}

export function errorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String(error.code).replace(/^functions\//, '')
    : '';
}

export const uncertainCodes = new Set(['internal', 'unknown', 'unavailable', 'cancelled', 'deadline-exceeded', '']);

export async function replayableBookingChange(
  uid: string,
  intent: readonly unknown[],
  build: (uid: string) => Promise<BookingWrite[]>,
  send: (request: MutationRequest) => Promise<unknown>,
  staffName?: string,
): Promise<readonly BookingWrite[]> {
  // A retry after a lost response, including after a reload, must replay the
  // identical request ID, document IDs and data before recomputing from the calendar.
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(intent)));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  const key = 'chiayi-livingwater-booking:mutation:' + uid + ':' + hash;
  let request = readPending(key);
  if (!request) {
    request = { requestId: crypto.randomUUID(), writes: await build(uid), ...(staffName ? { staffName } : {}) };
    remember(key, request);
  }
  try {
    await send(request);
    remember(key, null);
    return request.writes;
  } catch (error) {
    if (!uncertainCodes.has(errorCode(error))) remember(key, null);
    throw error;
  }
}
