import assert from 'node:assert/strict';
import test from 'node:test';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { getFirebaseUserId } from '../app/api/ai/firebase-session.ts';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

test('only accepts current ID tokens signed for this Firebase project', async (t) => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = await exportJWK(publicKey);
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ keys: [{ ...jwk, alg: 'RS256', kid: 'test-key' }] })
  );

  const now = Math.floor(Date.now() / 1000);
  const { projectId } = firebaseConfig;
  async function token(claims = {}, signingKey = privateKey) {
    return new SignJWT({
      sub: 'test-user',
      iss: `https://securetoken.google.com/${projectId}`,
      aud: projectId,
      iat: now - 1,
      auth_time: now - 1,
      exp: now + 3600,
      ...claims,
    }).setProtectedHeader({ alg: 'RS256', kid: 'test-key' }).sign(signingKey);
  }

  assert.equal(await getFirebaseUserId(null), null);
  assert.equal(await getFirebaseUserId('Bearer invalid'), null);
  assert.equal(await getFirebaseUserId(`Bearer ${await token()}`), 'test-user');
  assert.equal(await getFirebaseUserId(`Bearer ${await token({ aud: 'other-project' })}`), null);
  assert.equal(await getFirebaseUserId(`Bearer ${await token({ exp: now - 10 })}`), null);
  assert.equal(await getFirebaseUserId(`Bearer ${await token({ auth_time: now + 60 })}`), null);
  assert.equal(await getFirebaseUserId(`Bearer ${await token({ sub: '' })}`), null);
  const unrelated = await generateKeyPair('RS256');
  assert.equal(await getFirebaseUserId(`Bearer ${await token({}, unrelated.privateKey)}`), null);
});
