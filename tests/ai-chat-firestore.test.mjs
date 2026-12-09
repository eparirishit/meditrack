import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDocFromServer, getDocsFromServer,
  getFirestore, runTransaction, serverTimestamp, setDoc,
} from 'firebase/firestore';

const emulator = process.env.FIRESTORE_EMULATOR_HOST;

test('Firestore isolates both chat documents and the history list by account', { skip: !emulator }, async (t) => {
  const { hostname, port } = new URL(`http://${emulator}`);
  assert.ok(['127.0.0.1', 'localhost'].includes(hostname));
  const nonce = randomUUID();
  const aliceUid = `alice-${nonce}`;
  const bobUid = `bob-${nonce}`;

  function connect(uid) {
    const app = initializeApp({ projectId: 'demo-meditrack' }, uid ?? `guest-${nonce}`);
    t.after(() => deleteApp(app));
    const db = getFirestore(app);
    connectFirestoreEmulator(db, hostname, Number(port), uid ? { mockUserToken: { sub: uid } } : undefined);
    return db;
  }

  const alice = connect(aliceUid);
  const bob = connect(bobUid);
  const guest = connect();
  const summaries = `users/${aliceUid}/aiChats`;
  const titlePath = `${summaries}/session`;
  const transcriptPath = `users/${aliceUid}/aiChatTranscripts/session`;
  const title = { title: 'A private chat', updatedAt: serverTimestamp() };
  const transcript = { exchanges: [{ id: 'question', question: 'What does this label say?', answer: '' }] };
  await runTransaction(alice, async (transaction) => {
    transaction.set(doc(alice, titlePath), title);
    transaction.set(doc(alice, transcriptPath), transcript);
  });

  assert.equal((await getDocsFromServer(collection(alice, summaries))).size, 1);
  assert.deepEqual((await getDocFromServer(doc(alice, transcriptPath))).data(), transcript);
  const denied = { code: 'permission-denied' };
  await assert.rejects(getDocsFromServer(collection(bob, summaries)), denied);
  await assert.rejects(getDocFromServer(doc(bob, titlePath)), denied);
  await assert.rejects(getDocFromServer(doc(bob, transcriptPath)), denied);
  await assert.rejects(getDocFromServer(doc(guest, transcriptPath)), denied);
  await assert.rejects(setDoc(doc(bob, titlePath), title), denied);
  await assert.rejects(setDoc(doc(bob, transcriptPath), transcript), denied);
  await assert.rejects(deleteDoc(doc(bob, transcriptPath)), denied);

  await runTransaction(alice, async (transaction) => {
    transaction.delete(doc(alice, titlePath));
    transaction.delete(doc(alice, transcriptPath));
  });
  assert.equal((await getDocFromServer(doc(alice, titlePath))).exists(), false);
  assert.equal((await getDocFromServer(doc(alice, transcriptPath))).exists(), false);
});
