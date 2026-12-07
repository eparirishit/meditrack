import assert from 'node:assert/strict';
import test from 'node:test';
import { readJsonBody } from '../app/api/ai/request-body.ts';

test('accepts a JSON object within the byte limit', async () => {
  const body = '{"q":"é"}';
  const req = new Request('https://example.test', { method: 'POST', body });
  assert.deepEqual(await readJsonBody(req, Buffer.byteLength(body)), { body: { q: 'é' } });
});

test('rejects malformed JSON and non-object bodies', async () => {
  for (const body of ['{', 'null', '[]']) {
    const req = new Request('https://example.test', { method: 'POST', body });
    assert.equal((await readJsonBody(req, 32)).status, 400);
  }
});

test('caps streamed bytes and cancels the reader even without Content-Length', async () => {
  let cancelled = false;
  const req = new Request('https://example.test', {
    method: 'POST',
    duplex: 'half',
    body: new ReadableStream({
      pull(controller) {
        controller.enqueue(new Uint8Array(4));
      },
      cancel() {
        cancelled = true;
      },
    }),
  });
  assert.equal((await readJsonBody(req, 6)).status, 413);
  assert.equal(cancelled, true);
});
