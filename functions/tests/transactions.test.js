import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, describe, it } from 'node:test';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { runBookingMutation } from '../mutate.js';
import staffNames from '../staff-names.json' with { type: 'json' };

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
describe('booking transactions in Firestore', { skip: !emulator }, () => {
  assert.match(emulator, /^(127\.0\.0\.1|localhost):\d+$/, 'Only use a local emulator.');
  const app = initializeApp({projectId:'demo-booking-functions'}, 'test-' + randomUUID());
  // A unique emulator-only database makes repeated runs independent.
  const databaseId = 'run-' + randomUUID();
  const db = getFirestore(app, databaseId);
  const bookings = db.collection('bookings');
  const first = {uid:'user-a'};
  const second = {uid:'user-b'};
  const base = {venue:'馬可餐廳',startTime:'09:00',endTime:'10:00',borrower:'小組',purpose:'聚會'};
  const create = (id,data) => ({id,action:'create',data:{...base,...data}});
  const update = (id,data) => ({id,action:'update',data:{...base,...data}});
  const remove = id => ({id,action:'delete'});
  const request = (writes, extra = {}) => ({requestId:randomUUID(),writes,...extra});
  const call = (user, writes, extra) => runBookingMutation(db,user,request(writes,extra));
  const onDay = async date => (await bookings.where('date','==',date).get()).size;
  after(async () => { await db.terminate(); await deleteApp(app); });

  it('exactly one of two accounts takes an overlapping time, even on a new date', async () => {
    const date = '2099-02-01';
    const results = await Promise.allSettled([
      call(first,[create('one',{date})]),call(second,[create('two',{date,startTime:'09:30',endTime:'11:30'})]),
    ]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length,1);
    assert.equal(results.find(r => r.status === 'rejected').reason.details.reason,'slot-conflict');
    assert.equal(await onDay(date),1);
  });

  it('exactly one of two accounts gets the identical room and time; racing edits and creates are serialized as well', async () => {
    const date = '2099-02-09';
    const results = await Promise.allSettled([
      call(first,[create('exact-a',{date})]), call(second,[create('exact-b',{date})]),
    ]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length,1);
    assert.equal(results.find(result => result.status === 'rejected').reason.details.reason,'slot-conflict');
    assert.equal(await onDay(date),1);
    const nextDate = '2099-02-10';
    await call(first,[create('to-move',{date:nextDate,startTime:'13:00',endTime:'14:00'})]);
    const moveOrCreate = await Promise.allSettled([
      call(first,[update('to-move',{date:nextDate})]), call(second,[create('competing',{date:nextDate})]),
    ]);
    assert.equal(moveOrCreate.filter(result => result.status === 'fulfilled').length,1);
    const final = await bookings.where('date','==',nextDate).get();
    assert.equal(final.docs.filter(doc => doc.get('startTime') === '09:00').length,1);
  });

  it('the second account cannot edit, delete or assign itself ownership; owner can move and delete', async () => {
    const date = '2099-02-02', nextDate = '2099-02-03';
    await call(first,[create('mine',{date})]);
    await assert.rejects(call(second,[update('mine',{date,purpose:'新的用途'})]),{code:'permission-denied'});
    await assert.rejects(call(second,[remove('mine')]),{code:'permission-denied'});
    await assert.rejects(call(second,[update('mine',{date,ownerUid:second.uid})]),{code:'invalid-argument'});
    await call(first,[update('mine',{date:nextDate})]);
    await call(second,[create('new-user',{date})]);
    await call(first,[remove('mine')]);
    await call(second,[create('released',{date:nextDate})]);
    assert.equal((await bookings.doc('released').get()).get('ownerUid'),second.uid);
  });

  it('legacy slots block conflicts and a legacy owner-like field grants no ownership', async () => {
    const date = '2099-02-04';
    await bookings.doc('legacy').set({...base,date,uid:first.uid,ownerUid:first.uid});
    await assert.rejects(call(first,[update('legacy',{date})]),{code:'permission-denied'});
    await assert.rejects(call(first,[remove('legacy')]),{code:'permission-denied'});
    await assert.rejects(call(second,[create('fails',{date})]),{code:'already-exists'});
    await call(second,[create('adjoining',{date,startTime:'10:00',endTime:'11:00'})]);
    await call(second,[create('same-time-other-room',{date,venue:'副堂'})]);
  });

  it('a recognized staff name permits only one delegated deletion, never a delegated edit', async () => {
    const date = '2099-02-05';
    await bookings.doc('staff-target').set({...base,date,uid:'anonymous'});
    await call(first,[create('staff-other',{date,venue:'副堂'})]);
    await assert.rejects(call(second,[remove('staff-target')],{staffName:'非同工'}),{code:'permission-denied'});
    await assert.rejects(call(second,[remove('staff-target'),remove('staff-other')],{staffName:staffNames[0]}),{code:'permission-denied'});
    await assert.rejects(call(second,[update('staff-other',{date,venue:'副堂'})],{staffName:staffNames[0]}),{code:'permission-denied'});
    await call(second,[remove('staff-target')],{staffName:' '+staffNames[0]+' '});
    assert.equal((await bookings.doc('staff-target').get()).exists,false);
    const audited = await db.collection('bookingMutationReceipts').where('bookingId','==','staff-target').get();
    assert.equal(audited.docs[0].get('staffName'),staffNames[0]);
    await call(second,[remove('staff-other')],{staffName:staffNames[1]});
  });

  it('repeats are all-or-nothing across multiple dates; batch conflicts and church-wide races have one winner', async () => {
    const date = '2099-02-06', nextDate = '2099-02-07';
    await call(first,[create('booked',{date:nextDate})]);
    await assert.rejects(call(second,[create('not-written',{date}),create('taken',{date:nextDate})]),{code:'already-exists'});
    assert.equal(await onDay(date),0);
    await assert.rejects(call(first,[create('self1',{date}),create('self2',{date})]),{code:'already-exists'});
    const results = await Promise.allSettled([
      call(first,[create('whole',{date,venue:'全教會',bookingType:'sunday-service'})]),
      call(second,[create('individual',{date,venue:'副堂'})]),
    ]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length,1);
    assert.equal(await onDay(date),1);
  });

  it('simultaneous retries acknowledge the same receipt and never replay old changes', async () => {
    const date = '2099-02-08';
    const payload = request([create('retry',{date})]);
    const change = () => runBookingMutation(db,first,payload);
    assert.deepEqual(await Promise.all([change(),change()]),[{ok:true},{ok:true}]);
    await call(first,[remove('retry')]);
    await change();
    assert.equal(await onDay(date),0);
    await assert.rejects(runBookingMutation(db,first,{...payload,writes:[create('different',{date})]}),{code:'already-exists'});
    await assert.rejects(runBookingMutation(db,undefined,payload),{code:'unauthenticated'});
  });

  it('independent function instances reconcile the same request without repeating its changes', async () => {
    const otherApp = initializeApp({projectId:'demo-booking-functions'}, 'peer-' + randomUUID());
    const otherDb = getFirestore(otherApp, databaseId);
    try {
      const date = '2099-02-11', payload = request([create('between-instances',{date})]);
      const results = await Promise.allSettled([db,otherDb].map(client => runBookingMutation(client,first,payload)));
      for (const result of results) {
        if (result.status === 'rejected') assert.equal(result.reason.code,'unavailable');
        else assert.deepEqual(result.value,{ok:true});
      }
      assert.deepEqual(await runBookingMutation(otherDb,first,payload),{ok:true});
      assert.equal(await onDay(date),1);
    } finally {
      await otherDb.terminate();
      await deleteApp(otherApp);
    }
  });

  it('a lost acknowledgement succeeds only after a matching committed receipt is read', async () => {
    const date = '2099-02-12', payload = request([create('lost-ack',{date})]);
    const grpcError = Object.assign(new Error('response unavailable'), {code:14});
    const failingClient = (afterCommit) => ({
      collection: name => db.collection(name),
      async runTransaction(work) {
        if (afterCommit) await db.runTransaction(work);
        throw grpcError;
      },
    });
    await assert.rejects(runBookingMutation(failingClient(false),first,payload),{code:'unavailable'});
    assert.equal(await onDay(date),0);
    assert.deepEqual(await runBookingMutation(failingClient(true),first,payload),{ok:true});
    assert.equal(await onDay(date),1);
    await assert.rejects(runBookingMutation(failingClient(false),first,{
      ...payload,writes:[create('altered-payload',{date})],
    }),{code:'already-exists'});
  });
});
