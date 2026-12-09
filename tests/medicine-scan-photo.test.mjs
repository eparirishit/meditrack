import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  Bytes, collection, connectFirestoreEmulator, deleteDoc, doc, getDocFromServer, getDocsFromServer, getFirestore,
  query, runTransaction, serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { MAX_SCAN_PHOTO_BYTES, encodeScanPhoto, readScanPhotoBase64 } from '../lib/scan-photo.ts';

test('an already small JPEG is preserved exactly for extraction and storage', () => {
  const image = 'data:image/jpeg;base64,/9j/2Q==';
  const canvas = { toDataURL: () => image };
  assert.equal(encodeScanPhoto(canvas), image);
  assert.equal(readScanPhotoBase64(image), '/9j/2Q==');
});

test('rejects unsupported data URLs and oversized JPEGs', () => {
  const tooLarge = 'data:image/jpeg;base64,' + Buffer.alloc(MAX_SCAN_PHOTO_BYTES + 1).toString('base64');
  assert.throws(() => readScanPhotoBase64(tooLarge));
  assert.throws(() => readScanPhotoBase64('data:image/png;base64,aGVsbG8='));
});

test('re-encodes large photos until the scanner can use and save the same JPEG', (t) => {
  const oversized = 'data:image/jpeg;base64,' + 'A'.repeat((MAX_SCAN_PHOTO_BYTES / 3) * 4 + 4);
  const compressed = 'data:image/jpeg;base64,/9j/2Q==';
  const resized = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage() {} }),
    toDataURL: () => resized.width > 1800 ? oversized : compressed,
  };
  globalThis.document = { createElement: () => resized };
  t.after(() => { delete globalThis.document; });

  assert.equal(encodeScanPhoto({ width: 2400, height: 1600, toDataURL: () => oversized }), compressed);
  assert.equal(resized.width, 1800);
});

const emulator = process.env.FIRESTORE_EMULATOR_HOST;

test('only the owner can read the scan photo and Firestore commits the medicine and photo together', { skip: !emulator }, async (t) => {
  const { hostname, port } = new URL(`http://${emulator}`);
  assert.ok(['127.0.0.1', 'localhost'].includes(hostname));
  const id = randomUUID();
  const uid = `alice-${id}`;

  function connect(userId) {
    const app = initializeApp({ projectId: 'demo-meditrack' }, userId);
    t.after(() => deleteApp(app));
    const db = getFirestore(app);
    connectFirestoreEmulator(db, hostname, Number(port), { mockUserToken: { sub: userId } });
    return db;
  }

  const alice = connect(uid);
  const bob = connect(`bob-${id}`);
  const medicine = doc(alice, 'medicines', id);
  const photo = doc(alice, 'users', uid, 'medicineScanPhotos', id);
  const fields = { name: 'Sample medicine', expiry: '', userId: uid, hasScanPhoto: true, createdAt: serverTimestamp() };
  const jpeg = Bytes.fromBase64String('/9j/2Q==');
  const denied = { code: 'permission-denied' };

  await assert.rejects(setDoc(medicine, fields), denied);
  await assert.rejects(setDoc(photo, { jpeg }), denied);

  function save(image) {
    return runTransaction(alice, async (transaction) => {
      transaction.set(medicine, fields);
      transaction.set(photo, { jpeg: image });
    });
  }

  await assert.rejects(save(Bytes.fromUint8Array(new Uint8Array(MAX_SCAN_PHOTO_BYTES + 1))), denied);
  await save(jpeg);
  assert.equal((await getDocFromServer(photo)).get('jpeg').toBase64(), jpeg.toBase64());
  await assert.rejects(getDocFromServer(doc(bob, photo.path)), denied);
  await assert.rejects(updateDoc(medicine, { hasScanPhoto: false, updatedAt: serverTimestamp() }), denied);
  await assert.rejects(deleteDoc(medicine), denied);
  await assert.rejects(deleteDoc(photo), denied);

  await runTransaction(alice, async (transaction) => {
    transaction.delete(medicine);
    transaction.delete(photo);
  });

  assert.equal((await getDocFromServer(photo)).exists(), false);
  assert.equal((await getDocsFromServer(query(collection(alice, 'medicines'), where('userId', '==', uid)))).size, 0);
});
