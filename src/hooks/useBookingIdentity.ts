import { useEffect, useState } from 'react';
import {
  browserLocalPersistence,
  indexedDBLocalPersistence,
  onAuthStateChanged,
  setPersistence,
  signInAnonymously,
  type User,
} from 'firebase/auth';
import { auth } from '../firebase';

let pendingGuest: Promise<User> | null = null;

async function createPersistentGuest(): Promise<User> {
  // Avoid creating an identity the borrower loses on the next page load.
  try {
    await setPersistence(auth, indexedDBLocalPersistence);
  } catch {
    try {
      await setPersistence(auth, browserLocalPersistence);
    } catch {
      throw new Error('瀏覽器目前無法保存借用身分。請允許網站儲存資料，再重新送出預約。');
    }
  }
  if (auth.currentUser) return auth.currentUser;
  try {
    return (await signInAnonymously(auth)).user;
  } catch {
    throw new Error('暫時無法建立借用身分。請確認網路後再試，若持續發生請聯絡教會同工。');
  }
}

export async function ensureBookingIdentity(): Promise<User> {
  // Merely reading the calendar never creates a guest account. Wait for the
  // existing browser session to restore before assigning an owner to a write.
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;
  if (!pendingGuest) {
    pendingGuest = createPersistentGuest().finally(() => { pendingGuest = null; });
  }
  return pendingGuest;
}

export function useBookingIdentity() {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [ready, setReady] = useState(false);
  useEffect(() => onAuthStateChanged(auth, (next) => {
    setUser(next);
    setReady(true);
  }), []);
  return { user, ready, ensureUser: ensureBookingIdentity };
}
