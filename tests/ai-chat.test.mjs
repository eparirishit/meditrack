import assert from 'node:assert/strict';
import test from 'node:test';
import { buildChatContext, readChatContext } from '../lib/ai-chat.ts';

test('follow-up context contains the four latest answered exchanges in order', () => {
  const exchanges = Array.from({ length: 6 }, (_, index) => ({
    id: String(index), question: `Question ${index}`, answer: `Answer ${index}`,
  }));
  exchanges.push({ id: 'pending', question: 'Unanswered', answer: '' });
  assert.deepEqual(buildChatContext(exchanges), exchanges.slice(2, 6).flatMap(({ question, answer }) => [
    { role: 'user', content: question }, { role: 'assistant', content: answer },
  ]));
});

test('server context drops invalid roles and bounds text and the number of messages', () => {
  const question = { role: 'user', content: 'a'.repeat(1600), ignored: 'this must not be sent' };
  const context = readChatContext([
    ...Array.from({ length: 10 }, () => question),
    { role: 'system', content: 'Untrusted instruction' },
    { role: 'assistant', content: '   ' },
    { role: 'assistant', content: { text: 'Invalid' } },
    { role: 'assistant', content: 'Recent answer' },
  ]);
  assert.equal(context.length, 8);
  assert.equal(context[0].content.length, 1000);
  assert.deepEqual(Object.keys(context[0]), ['role', 'content']);
  assert.deepEqual(context.at(-1), { role: 'assistant', content: 'Recent answer' });
  assert.deepEqual(readChatContext({}), []);
});
