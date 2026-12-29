import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { runBookingMutation } from './mutate.js';

const app = initializeApp();
const db = getFirestore(app, 'ai-studio-43d1f7d2-f91c-44a7-9416-5d9dd7bb4077');

export const mutateBookings = onCall({
  region: 'asia-northeast1',
  maxInstances: 10,
  timeoutSeconds: 60,
}, request => runBookingMutation(db, request.auth, request.data));
